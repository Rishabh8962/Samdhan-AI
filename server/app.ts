import crypto from 'crypto';
import express from 'express';
import { z } from 'zod';
import {
  apiRateLimiter,
  createAuditEntry,
  extractBearerUser,
  hashPassword,
  requirePermission,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth';
import {
  analyzeMultilingualComplaint,
  embedTextsWithGemini,
  hasLiveGeminiKey,
  synthesizeClusterRootCause,
} from './geminiService';
import {
  analyzeResolutionQualityBatch,
  assessResolutionQuality,
  buildAnalyticsEvaluation,
  buildDashboardAggregation,
  complaintsToCsv,
  cosineSimilarity,
  extractSemanticConceptTags,
  filterComplaints,
  findSimilarComplaints,
  maskPhoneNumber,
  maskPII,
  parseCsvRows,
} from './intelligenceEngine';
import { analyzeComplaintLocally } from './nlpFallback';
import {
  appendAuditLog,
  ingestAnalyzedComplaint,
  loadDatabase,
  saveDatabase,
  updateInterventionRecord,
  verifyClusterHypothesis,
} from './store';
import type {
  ComplaintRecord,
  ImportJobRecord,
  PreventiveIntervention,
  SemanticSearchResultItem,
  TaxonomyEntry,
  UserAccount,
  UserRole,
} from '../src/types';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use('/api', apiRateLimiter(240));

  const recordAudit = appendAuditLog;

  // Health & system capability endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'Samadhan AI',
      geminiConfigured: hasLiveGeminiKey(),
    });
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION & USER MANAGEMENT (RBAC)
  // ---------------------------------------------------------------------------
  app.get('/api/auth/status', (_req, res) => {
    const db = loadDatabase();
    const hasClaimedPassword = db.users.some((u) => Boolean(u.passwordHash));
    res.json({
      envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE),
      hasClaimedPassword,
      demoAccounts: db.users
        .filter((u) => u.active)
        .map(({ passwordHash: _ph, ...safe }) => safe),
    });
  });

  app.post('/api/auth/demo-session', (req, res) => {
    const schema = z.object({
      role: z.enum([
        'Super Administrator',
        'State Administrator',
        'Department Administrator',
        'District Officer',
        'Data Analyst',
        'Auditor',
      ]),
      districtScope: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid demo role requested.' });
      return;
    }

    const db = loadDatabase();
    const matched =
      db.users.find((u) => u.role === parsed.data.role && u.active) || db.users[0];
    if (!matched) {
      res.status(404).json({ error: 'No active officer profile found for this role.' });
      return;
    }

    const { passwordHash: _ph, ...safeUser } = matched;
    const scopedUser = {
      ...safeUser,
      districtScope: parsed.data.districtScope || safeUser.districtScope,
    };
    const { token, expiresAt } = signSessionToken(scopedUser);

    recordAudit(
      createAuditEntry(
        scopedUser.email,
        scopedUser.role,
        'auth:demo_session',
        '/api/auth/demo-session',
        'ALLOWED',
        `Issued signed Bearer session for role ${scopedUser.role} (${scopedUser.districtScope}).`,
      ),
    );

    res.json({ token, user: scopedUser, expiresAt });
  });

  app.post('/api/auth/login', (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
      districtScope: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password (min 6 chars) required.' });
      return;
    }

    const db = loadDatabase();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase() && u.active,
    );
    if (!user) {
      recordAudit(
        createAuditEntry(
          parsed.data.email,
          'Unknown',
          'auth:login',
          '/api/auth/login',
          'DENIED',
          'Unknown or inactive officer email.',
        ),
      );
      res.status(401).json({ error: 'Invalid official email or passcode.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE;
    let valid = false;

    if (envPasscode && envPasscode.length >= 6) {
      const a = Buffer.from(parsed.data.password);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (user.passwordHash) {
      valid = verifyPassword(parsed.data.password, user.passwordHash);
    } else {
      // First-run bootstrap: atomically claim and hash user-chosen passcode via scrypt
      user.passwordHash = hashPassword(parsed.data.password);
      saveDatabase(db);
      valid = true;
    }

    if (!valid) {
      recordAudit(
        createAuditEntry(
          user.email,
          user.role,
          'auth:login',
          '/api/auth/login',
          'DENIED',
          'Invalid passcode supplied.',
        ),
      );
      res.status(401).json({ error: 'Invalid official email or passcode.' });
      return;
    }

    const { passwordHash: _ph, ...safeUser } = user;
    const scopedUser = {
      ...safeUser,
      districtScope: parsed.data.districtScope || safeUser.districtScope,
    };
    const { token, expiresAt } = signSessionToken(scopedUser);

    recordAudit(
      createAuditEntry(
        scopedUser.email,
        scopedUser.role,
        'auth:login',
        '/api/auth/login',
        'ALLOWED',
        `Authenticated officer session started (${scopedUser.role}).`,
      ),
    );

    res.json({ token, user: scopedUser, expiresAt });
  });

  app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
    const authUser = extractBearerUser(req);
    if (!authUser) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({
      user: {
        id: authUser.sub,
        name: authUser.name,
        email: authUser.email,
        role: authUser.role,
        departmentScope: authUser.departmentScope,
        districtScope: authUser.districtScope,
        active: true,
        createdAt: '',
      },
    });
  });

  app.get(
    '/api/users',
    requirePermission('read:audit', recordAudit),
    (_req, res) => {
      const db = loadDatabase();
      res.json({
        users: db.users.map(({ passwordHash: _ph, ...safe }) => safe),
      });
    },
  );

  app.post(
    '/api/users',
    requirePermission('manage:users', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        name: z.string().min(2),
        email: z.string().email(),
        role: z.enum([
          'Super Administrator',
          'State Administrator',
          'Department Administrator',
          'District Officer',
          'Data Analyst',
          'Auditor',
        ]),
        departmentScope: z.string().min(2),
        districtScope: z.string().min(2),
        password: z.string().min(6),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user data.' });
        return;
      }
      const db = loadDatabase();
      if (db.users.some((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase())) {
        res.status(409).json({ error: 'An officer account with this email already exists.' });
        return;
      }
      const newUser: UserAccount = {
        id: `USR-${String(db.users.length + 1).padStart(2, '0')}`,
        name: parsed.data.name.trim(),
        email: parsed.data.email.trim().toLowerCase(),
        role: parsed.data.role as UserRole,
        departmentScope: parsed.data.departmentScope,
        districtScope: parsed.data.districtScope,
        active: true,
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(parsed.data.password),
      };
      db.users.push(newUser);
      saveDatabase(db);

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'user:create',
          newUser.email,
          'ALLOWED',
          `Provisioned ${newUser.role} account.`,
        ),
      );

      const { passwordHash: _ph, ...safe } = newUser;
      res.status(201).json({ user: safe });
    },
  );

  app.patch(
    '/api/users/:id',
    requirePermission('manage:users', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        active: z.boolean().optional(),
        role: z
          .enum([
            'Super Administrator',
            'State Administrator',
            'Department Administrator',
            'District Officer',
            'Data Analyst',
            'Auditor',
          ])
          .optional(),
        districtScope: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid user update payload.' });
        return;
      }
      const db = loadDatabase();
      const target = db.users.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (typeof parsed.data.active === 'boolean') target.active = parsed.data.active;
      if (parsed.data.role) target.role = parsed.data.role;
      if (parsed.data.districtScope) target.districtScope = parsed.data.districtScope;
      saveDatabase(db);

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'user:update',
          target.email,
          'ALLOWED',
          `Updated role=${target.role}, active=${target.active}.`,
        ),
      );

      const { passwordHash: _ph, ...safe } = target;
      res.json({ user: safe });
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 1: COMMAND CENTER DASHBOARD
  // ---------------------------------------------------------------------------
  app.get('/api/dashboard', (req, res) => {
    const db = loadDatabase();
    const timeframeDays = req.query.timeframeDays ? Number(req.query.timeframeDays) : undefined;
    const filters = {
      department: (req.query.department as string) || 'All',
      district: (req.query.district as string) || 'All',
      category: (req.query.category as string) || 'All',
      timeframeDays: Number.isFinite(timeframeDays) ? timeframeDays : undefined,
    };
    const dashboard = buildDashboardAggregation(
      db.complaints,
      db.clusters,
      db.interventions,
      filters,
    );
    res.json(dashboard);
  });

  // ---------------------------------------------------------------------------
  // MODULE 2, 3, 4: GRIEVANCE EXPLORER, SEMANTIC SEARCH & NLP INGESTION
  // ---------------------------------------------------------------------------
  app.get('/api/complaints', (req, res) => {
    const db = loadDatabase();
    const timeframeDays = req.query.timeframeDays ? Number(req.query.timeframeDays) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize) || 25));

    const filtered = filterComplaints(db.complaints, {
      search: (req.query.search as string) || '',
      department: (req.query.department as string) || 'All',
      district: (req.query.district as string) || 'All',
      category: (req.query.category as string) || 'All',
      status: (req.query.status as string) || 'All',
      repeatOnly: req.query.repeatOnly === 'true',
      timeframeDays: Number.isFinite(timeframeDays) ? timeframeDays : undefined,
      dateFrom: (req.query.dateFrom as string) || undefined,
      dateTo: (req.query.dateTo as string) || undefined,
      clusterId: (req.query.clusterId as string) || undefined,
      sortBy: (req.query.sortBy as 'date_desc' | 'date_asc' | 'repeat_desc' | 'severity_desc') || 'date_desc',
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    const items = filtered
      .slice(start, start + pageSize)
      .map(({ embedding: _emb, ...rest }) => rest);

    res.json({
      complaints: items,
      total,
      page: safePage,
      pageSize,
      totalPages,
    });
  });

  app.get('/api/complaints/:id', (req, res) => {
    const db = loadDatabase();
    const found = db.complaints.find((c) => c.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Complaint record not found.' });
      return;
    }
    const cluster = found.clusterId
      ? db.clusters.find((cl) => cl.id === found.clusterId) ?? null
      : null;

    const related = findSimilarComplaints(
      found.embedding,
      `${found.originalText} ${found.translatedText}`,
      found.semanticConceptTags,
      db.complaints,
      found.id,
      5,
      {
        district: found.district,
        registeredAt: found.registeredAt,
        service: found.service,
      },
    ).map((m) => {
      const { embedding: _emb, ...clean } = m.complaint;
      return {
        ...m,
        complaint: clean,
      };
    });

    const resolutionAssessment = assessResolutionQuality(
      found,
      db.complaints,
      db.resolutionReviews[found.id],
    );

    const { embedding: _emb, ...cleanFound } = found;
    res.json({
      complaint: cleanFound,
      cluster,
      resolutionAssessment,
      relatedComplaints: related,
    });
  });

  app.post('/api/complaints/semantic-search', async (req, res) => {
    const schema = z.object({
      query: z.string().min(2),
      district: z.string().optional(),
      department: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a search query of at least 2 characters.' });
      return;
    }

    const db = loadDatabase();
    const candidates = filterComplaints(db.complaints, {
      district: parsed.data.district,
      department: parsed.data.department,
    });

    try {
      const missingIndices: number[] = [];
      const textsToEmbed: string[] = [parsed.data.query];

      candidates.forEach((c, idx) => {
        if (!c.embedding || c.embedding.length < 12) {
          missingIndices.push(idx);
          textsToEmbed.push(
            c.language === 'en'
              ? `${c.normalizedText} ${c.category}`
              : `${c.translatedText} ${c.normalizedText} ${c.category}`,
          );
        }
      });

      const { vectors, mode } = await embedTextsWithGemini(textsToEmbed);
      const queryVector = vectors[0];

      if (missingIndices.length > 0 && vectors.length > 1) {
        missingIndices.forEach((candIdx, vecOffset) => {
          const v = vectors[vecOffset + 1];
          if (v && v.length > 0) {
            candidates[candIdx].embedding = v;
          }
        });
        saveDatabase(db);
      }

      const results: SemanticSearchResultItem[] = candidates
        .map((c) => {
          const sim =
            c.embedding && queryVector && c.embedding.length === queryVector.length
              ? Math.max(0, cosineSimilarity(queryVector, c.embedding))
              : 0;
          const { embedding: _emb, ...clean } = c;
          return {
            complaint: clean as ComplaintRecord,
            similarityPct: Math.min(99, Math.round(sim * 100)),
            matchMode: (mode === 'gemini-embedding-2' ? 'gemini-embedding' : 'hybrid-semantic') as
              | 'gemini-embedding'
              | 'hybrid-semantic',
          };
        })
        .filter((r) => r.similarityPct >= 45)
        .sort((a, b) => b.similarityPct - a.similarityPct)
        .slice(0, 15);

      res.json({ results, mode });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Semantic search failed due to upstream API error.';
      res.status(502).json({ error: message });
    }
  });

  app.post(
    '/api/complaints',
    requirePermission('write:complaints', recordAudit),
    async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        text: z.string().min(8, 'Complaint description must be at least 8 characters.'),
        district: z.string().optional(),
        department: z.string().optional(),
        citizenPhone: z.string().optional(),
        isRepeat: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid complaint payload.' });
        return;
      }

      try {
        const safeOriginal = maskPII(parsed.data.text.trim());
        const analyzed = await analyzeMultilingualComplaint(safeOriginal, {
          district: parsed.data.district,
          department: parsed.data.department,
        });

        const db = loadDatabase();
        const nextNum = 84150 + db.complaints.length;
        const newComplaint: ComplaintRecord = {
          id: `CMP-${Date.now()}`,
          helplineRef: `CM181-2026-${nextNum}`,
          registeredAt: new Date().toISOString(),
          district: analyzed.district,
          blockOrWard: analyzed.blockOrWard,
          villageOrLocality: analyzed.villageOrLocality,
          department: analyzed.department,
          category: analyzed.category,
          service: analyzed.service,
          language: analyzed.language,
          originalText: safeOriginal,
          normalizedText: maskPII(analyzed.normalizedText),
          translatedText: maskPII(analyzed.translatedText),
          aiSummary: analyzed.aiSummary,
          entities: analyzed.entities,
          status: parsed.data.isRepeat || analyzed.entities.recurringSignal ? 'Reopened' : 'Open',
          isRepeat: Boolean(parsed.data.isRepeat || analyzed.entities.recurringSignal),
          repeatCount: parsed.data.isRepeat || analyzed.entities.recurringSignal ? 2 : 1,
          clusterId: null,
          maskedCitizenPhone: maskPhoneNumber(parsed.data.citizenPhone || '9826004199'),
          citizenHash: `cz-live-${Date.now()}`,
          severity: analyzed.severity,
          semanticConceptTags: extractSemanticConceptTags(
            `${safeOriginal} ${analyzed.translatedText} ${analyzed.category}`,
          ),
          embedding: analyzed.embedding,
          isDemonstrationData: false,
          analysisMode: analyzed.analysisMode,
        };

        const result = ingestAnalyzedComplaint(newComplaint);

        recordAudit(
          createAuditEntry(
            req.authUser!.email,
            req.authUser!.role,
            'complaint:ingest',
            newComplaint.helplineRef,
            'ALLOWED',
            `Analyzed (${analyzed.analysisMode}) and clustered into ${result.cluster?.id || 'standalone'}.`,
          ),
        );

        const { embedding: _emb, ...cleanComplaint } = result.complaint;
        res.status(201).json({
          complaint: cleanComplaint,
          cluster: result.cluster,
          relatedCount: result.relatedCount,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Multilingual NLP analysis failed.';
        res.status(502).json({ error: message });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 5 & 11: CLUSTERS, ROOT-CAUSE SYNTHESIS & OFFICER VERIFICATION
  // ---------------------------------------------------------------------------
  app.get('/api/clusters', (req, res) => {
    const db = loadDatabase();
    const district = (req.query.district as string) || 'All';
    const department = (req.query.department as string) || 'All';

    const clusters = db.clusters.filter((cl) => {
      if (district !== 'All' && cl.district !== district) return false;
      if (department !== 'All' && cl.department !== department) return false;
      return true;
    });

    res.json({ clusters });
  });

  app.get('/api/clusters/:id', (req, res) => {
    const db = loadDatabase();
    const cluster = db.clusters.find((cl) => cl.id === req.params.id);
    if (!cluster) {
      res.status(404).json({ error: 'Cluster not found.' });
      return;
    }
    const complaints = db.complaints
      .filter((c) => c.clusterId === cluster.id)
      .slice(0, 30)
      .map(({ embedding: _emb, ...clean }) => clean);
    const interventions = db.interventions.filter((iv) => iv.clusterId === cluster.id);
    res.json({ cluster, complaints, interventions });
  });

  app.post(
    '/api/clusters/:id/analyze-root-cause',
    requirePermission('verify:clusters', recordAudit),
    async (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const cluster = db.clusters.find((cl) => cl.id === req.params.id);
      if (!cluster) {
        res.status(404).json({ error: 'Cluster not found.' });
        return;
      }
      const clusterComplaints = db.complaints.filter((c) => c.clusterId === cluster.id);
      try {
        const synthesis = await synthesizeClusterRootCause(cluster, clusterComplaints);
        cluster.rootCauseSummary = synthesis.rootCauseSummary;
        cluster.rootCauseEvidence = synthesis.rootCauseEvidence;
        cluster.recommendedAction = synthesis.recommendedAction;
        cluster.affectedInfrastructure = synthesis.affectedInfrastructure;
        cluster.confidenceLevel = synthesis.confidenceLevel;
        cluster.confidenceExplanation = synthesis.confidenceExplanation;
        cluster.alternativeExplanations = synthesis.alternativeExplanations;
        cluster.missingEvidence = synthesis.missingEvidence;
        cluster.verificationSteps = synthesis.verificationSteps;
        cluster.status =
          cluster.status === 'Active Hotspot' ? 'Root Cause Identified' : cluster.status;
        cluster.aiAnalyzedAt = new Date().toISOString();
        saveDatabase(db);

        recordAudit(
          createAuditEntry(
            req.authUser!.email,
            req.authUser!.role,
            'cluster:synthesize',
            cluster.id,
            'ALLOWED',
            `Refreshed root-cause hypothesis (${synthesis.confidenceLevel} confidence).`,
          ),
        );

        res.json({ cluster });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Root-cause synthesis failed.';
        res.status(502).json({ error: message });
      }
    },
  );

  app.post(
    '/api/clusters/:id/verify',
    requirePermission('verify:clusters', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        status: z.enum([
          'Awaiting Review',
          'Confirmed',
          'Partially Confirmed',
          'Rejected',
          'Further Investigation Required',
          'Under Verification',
          'Verified',
        ]),
        comment: z.string().min(4, 'Verification comment must be at least 4 characters.'),
        evidenceNote: z.string().optional(),
        correctedRootCause: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification payload.' });
        return;
      }

      const updated = verifyClusterHypothesis(req.params.id, {
        ...parsed.data,
        officerName: req.authUser!.name,
        officerRole: req.authUser!.role,
      });

      if (!updated) {
        res.status(404).json({ error: 'Cluster not found.' });
        return;
      }

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'cluster:verify',
          updated.id,
          'ALLOWED',
          `Officer verification status set to "${parsed.data.status}".`,
        ),
      );

      res.json({ cluster: updated });
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 6: RESOLUTION-QUALITY INTELLIGENCE
  // ---------------------------------------------------------------------------
  app.get('/api/resolution-quality', (req, res) => {
    const db = loadDatabase();
    const flag = (req.query.flag as string) || 'All';
    const department = (req.query.department as string) || 'All';
    const district = (req.query.district as string) || 'All';

    const batch = analyzeResolutionQualityBatch(db.complaints, db.resolutionReviews);
    const filteredAssessments = batch.assessments.filter((a) => {
      if (flag !== 'All' && a.flag !== flag) return false;
      if (department !== 'All' && a.department !== department) return false;
      if (district !== 'All' && a.district !== district) return false;
      return true;
    });

    res.json({
      summary: batch.summary,
      assessments: filteredAssessments.slice(0, 80),
      totalMatching: filteredAssessments.length,
    });
  });

  app.post(
    '/api/resolution-quality/:id/review',
    requirePermission('verify:clusters', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        officerReviewNote: z.string().min(4),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please provide a resolution review note (min 4 chars).' });
        return;
      }

      const db = loadDatabase();
      const target = db.complaints.find((c) => c.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      db.resolutionReviews[target.id] = {
        officerReviewNote: parsed.data.officerReviewNote.trim(),
        reviewedBy: `${req.authUser!.name} (${req.authUser!.role})`,
        reviewedAt: new Date().toISOString(),
      };
      saveDatabase(db);

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'resolution_quality:review',
          target.helplineRef,
          'ALLOWED',
          `Flagged/reviewed resolution quality: ${parsed.data.officerReviewNote.trim()}`,
        ),
      );

      const assessment = assessResolutionQuality(
        target,
        db.complaints,
        db.resolutionReviews[target.id],
      );
      res.json({ assessment });
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 10 & 12: PREVENTIVE INTERVENTIONS LIFECYCLE
  // ---------------------------------------------------------------------------
  app.get('/api/interventions', (req, res) => {
    const db = loadDatabase();
    const status = (req.query.status as string) || 'All';
    const items = db.interventions.filter((iv) =>
      status === 'All' ? true : iv.status === status,
    );
    res.json({ interventions: items });
  });

  app.post(
    '/api/interventions',
    requirePermission('manage:interventions', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        clusterId: z.string(),
        title: z.string().min(4),
        actionPlan: z.string().min(8),
        nodalOfficer: z.string().min(2),
        estimatedCostBand: z.string().optional(),
        priority: z.enum(['Critical', 'High', 'Medium']).optional(),
        deadline: z.string().optional(),
        verificationMethod: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid intervention payload.' });
        return;
      }
      const db = loadDatabase();
      const cluster = db.clusters.find((c) => c.id === parsed.data.clusterId);
      if (!cluster) {
        res.status(404).json({ error: 'Referenced cluster not found.' });
        return;
      }

      const newIv: PreventiveIntervention = {
        id: `IV-${200 + db.interventions.length + 1}`,
        clusterId: cluster.id,
        clusterTitle: cluster.title,
        department: cluster.department,
        district: cluster.district,
        title: parsed.data.title,
        actionPlan: parsed.data.actionPlan,
        nodalOfficer: parsed.data.nodalOfficer,
        estimatedCostBand: parsed.data.estimatedCostBand || 'To Be Estimated by Line Dept',
        status: 'Awaiting Review',
        priority: parsed.data.priority || (cluster.severity === 'Low' ? 'Medium' : cluster.severity),
        createdAt: new Date().toISOString(),
        deadline: parsed.data.deadline,
        verificationMethod:
          parsed.data.verificationMethod || '14-day post-action repeat-complaint monitoring',
        monitoringPeriodDays: 14,
        fieldNotes: [
          {
            id: `fn-${Date.now()}`,
            timestamp: new Date().toISOString(),
            author: req.authUser!.name,
            note: `Intervention proposal promoted from cluster ${cluster.id}.`,
          },
        ],
        baselineWeeklyComplaints: Math.max(2, cluster.complaintCount),
        postInterventionWeeklyComplaints: Math.max(2, cluster.complaintCount),
        repeatReductionPct: 0,
        preventedComplaintsEst: 0,
      };

      db.interventions.unshift(newIv);
      saveDatabase(db);

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'intervention:create',
          newIv.id,
          'ALLOWED',
          `Created preventive proposal "${newIv.title}" for cluster ${cluster.id}.`,
        ),
      );

      res.status(201).json({ intervention: newIv });
    },
  );

  app.patch(
    '/api/interventions/:id',
    requirePermission('manage:interventions', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        status: z
          .enum([
            'Identified',
            'Awaiting Review',
            'Approved',
            'Under Investigation',
            'Action Planned',
            'In Progress',
            'Completed',
            'Monitoring',
            'Verified',
            'Reopened',
            'Rejected',
            'Dismissed',
          ])
          .optional(),
        nodalOfficer: z.string().optional(),
        fieldNote: z.string().optional(),
        postInterventionWeeklyComplaints: z.number().min(0).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid intervention update payload.' });
        return;
      }

      const updated = updateInterventionRecord(req.params.id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Intervention not found.' });
        return;
      }

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'intervention:update',
          updated.id,
          'ALLOWED',
          `Updated status=${updated.status}${parsed.data.fieldNote ? ' with field note' : ''}.`,
        ),
      );

      res.json({ intervention: updated });
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 14: DATASET INGESTION (CSV / JSON)
  // ---------------------------------------------------------------------------
  app.get('/api/datasets/imports', (_req, res) => {
    const db = loadDatabase();
    res.json({ imports: db.importJobs });
  });

  app.post(
    '/api/datasets/import',
    requirePermission('ingest:datasets', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        fileName: z.string().min(1),
        format: z.enum(['CSV', 'JSON']),
        content: z.string().min(5).max(1_500_000),
        columnMap: z
          .object({
            description: z.string().default('description'),
            district: z.string().default('district'),
            department: z.string().default('department'),
            helplineRef: z.string().default('helplineRef'),
            phone: z.string().default('phone'),
            status: z.string().default('status'),
          })
          .optional(),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid dataset payload.' });
        return;
      }

      const db = loadDatabase();
      const map = parsed.data.columnMap || {
        description: 'description',
        district: 'district',
        department: 'department',
        helplineRef: 'helplineRef',
        phone: 'phone',
        status: 'status',
      };

      const existingRefs = new Set(db.complaints.map((c) => c.helplineRef));
      const errors: string[] = [];
      let totalRows = 0;
      let acceptedRows = 0;
      let duplicateRows = 0;
      let rejectedRows = 0;
      let piiRedactedCount = 0;

      const normalizedRecords: Array<Record<string, string>> = [];

      if (parsed.data.format === 'CSV') {
        const { headers, rows } = parseCsvRows(parsed.data.content);
        if (headers.length === 0 || rows.length === 0) {
          res.status(400).json({ error: 'CSV contains no data rows.' });
          return;
        }
        totalRows = rows.length;
        rows.slice(0, 200).forEach((cells) => {
          const obj: Record<string, string> = {};
          headers.forEach((h, idx) => {
            obj[h] = cells[idx] ?? '';
          });
          normalizedRecords.push(obj);
        });
      } else {
        try {
          const arr = JSON.parse(parsed.data.content);
          if (!Array.isArray(arr) || arr.length === 0) {
            res.status(400).json({ error: 'JSON dataset must be a non-empty array of records.' });
            return;
          }
          totalRows = arr.length;
          arr.slice(0, 200).forEach((item) => {
            const obj: Record<string, string> = {};
            if (item && typeof item === 'object') {
              for (const [k, v] of Object.entries(item)) {
                obj[k] = String(v ?? '');
              }
            }
            normalizedRecords.push(obj);
          });
        } catch {
          res.status(400).json({ error: 'Malformed JSON dataset payload.' });
          return;
        }
      }

      normalizedRecords.forEach((row, idx) => {
        const rawText = (row[map.description] || row.originalText || row.text || '').trim();
        if (rawText.length < 6) {
          rejectedRows++;
          errors.push(`Row ${idx + 1}: Missing or too short grievance description.`);
          return;
        }

        const ref = (row[map.helplineRef] || `CM181-IMP-${Date.now()}-${idx}`).trim();
        if (existingRefs.has(ref)) {
          duplicateRows++;
          return;
        }
        existingRefs.add(ref);

        const maskedText = maskPII(rawText);
        if (maskedText !== rawText || (row[map.phone] && row[map.phone].trim().length > 0)) {
          piiRedactedCount++;
        }

        const analyzed = analyzeComplaintLocally(maskedText, {
          district: row[map.district] || undefined,
          department: row[map.department] || undefined,
        });

        const rawStatus = (row[map.status] || '').trim();
        const status =
          rawStatus === 'Resolved' ||
          rawStatus === 'Reopened' ||
          rawStatus === 'Under Investigation' ||
          rawStatus === 'Open'
            ? rawStatus
            : analyzed.entities.recurringSignal
              ? 'Reopened'
              : 'Open';

        const rec: ComplaintRecord = {
          id: `CMP-IMP-${Date.now()}-${idx}`,
          helplineRef: ref,
          registeredAt: new Date().toISOString(),
          district: analyzed.district,
          blockOrWard: analyzed.blockOrWard,
          villageOrLocality: analyzed.villageOrLocality,
          department: analyzed.department,
          category: analyzed.category,
          service: analyzed.service,
          language: analyzed.language,
          originalText: maskedText,
          normalizedText: maskPII(analyzed.normalizedText),
          translatedText: maskPII(analyzed.translatedText),
          aiSummary: analyzed.aiSummary,
          entities: analyzed.entities,
          status,
          isRepeat: status === 'Reopened' || analyzed.entities.recurringSignal,
          repeatCount: status === 'Reopened' ? 2 : 1,
          clusterId: null,
          maskedCitizenPhone: maskPhoneNumber(row[map.phone] || '9800000000'),
          citizenHash: `cz-imp-${Date.now()}-${idx}`,
          severity: analyzed.severity,
          semanticConceptTags: extractSemanticConceptTags(
            `${maskedText} ${analyzed.translatedText} ${analyzed.category}`,
          ),
          embedding: analyzed.embedding,
          isDemonstrationData: true,
          analysisMode: 'bilingual-local-fallback',
        };

        ingestAnalyzedComplaint(rec);
        acceptedRows++;
      });

      const job: ImportJobRecord = {
        id: `IMP-${Date.now()}`,
        fileName: parsed.data.fileName,
        format: parsed.data.format,
        importedAt: new Date().toISOString(),
        importedBy: req.authUser!.email,
        totalRows,
        acceptedRows,
        duplicateRows,
        rejectedRows,
        piiRedactedCount,
        status: errors.length > 0 ? 'Completed with Warnings' : 'Completed',
        errors: errors.slice(0, 15),
      };

      const refreshedDb = loadDatabase();
      refreshedDb.importJobs.unshift(job);
      saveDatabase(refreshedDb);

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'dataset:import',
          job.id,
          'ALLOWED',
          `Imported ${acceptedRows}/${totalRows} rows (${duplicateRows} duplicates skipped, ${piiRedactedCount} PII redactions).`,
        ),
      );

      res.status(201).json({ job });
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 7: CONFIGURABLE SERVICE TAXONOMY
  // ---------------------------------------------------------------------------
  app.get('/api/taxonomy', (_req, res) => {
    const db = loadDatabase();
    res.json({ taxonomy: db.taxonomy });
  });

  app.post(
    '/api/taxonomy',
    requirePermission('manage:taxonomy', recordAudit),
    (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        department: z.string().min(2),
        service: z.string().min(2),
        category: z.string().min(2),
        subcategory: z.string().min(2),
        complaintType: z.string().min(2),
        possibleRootCauses: z.array(z.string()).min(1),
        legacyAliases: z.array(z.string()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid taxonomy node.' });
        return;
      }

      const db = loadDatabase();
      const entry: TaxonomyEntry = {
        id: `TAX-${String(db.taxonomy.length + 1).padStart(2, '0')}`,
        version: 'v1.5',
        department: parsed.data.department.trim(),
        service: parsed.data.service.trim(),
        category: parsed.data.category.trim(),
        subcategory: parsed.data.subcategory.trim(),
        complaintType: parsed.data.complaintType.trim(),
        possibleRootCauses: parsed.data.possibleRootCauses,
        legacyAliases: parsed.data.legacyAliases || [],
        updatedAt: new Date().toISOString(),
      };
      db.taxonomy.unshift(entry);
      saveDatabase(db);

      recordAudit(
        createAuditEntry(
          req.authUser!.email,
          req.authUser!.role,
          'taxonomy:create',
          entry.id,
          'ALLOWED',
          `Added taxonomy mapping: ${entry.department} -> ${entry.category}.`,
        ),
      );

      res.status(201).json({ entry });
    },
  );

  // ---------------------------------------------------------------------------
  // MODULE 13 & PART 11: ANALYTICS, PILOT EVALUATION & CSV EXPORTS
  // ---------------------------------------------------------------------------
  app.get('/api/analytics', (_req, res) => {
    const db = loadDatabase();
    res.json(buildAnalyticsEvaluation(db.complaints, db.clusters, db.interventions));
  });

  app.get('/api/reports/export.csv', (req, res) => {
    const db = loadDatabase();
    const filtered = filterComplaints(db.complaints, {
      department: (req.query.department as string) || 'All',
      district: (req.query.district as string) || 'All',
      category: (req.query.category as string) || 'All',
      status: (req.query.status as string) || 'All',
    });
    const csv = complaintsToCsv(filtered);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="samadhan-ai-grievance-report.csv"');
    res.send(csv);
  });

  // ---------------------------------------------------------------------------
  // MODULE 16: SECURITY & ACCESS AUDIT LOGS
  // ---------------------------------------------------------------------------
  app.get(
    '/api/audit-logs',
    requirePermission('read:audit', recordAudit),
    (_req, res) => {
      const db = loadDatabase();
      res.json({ logs: db.auditLogs.slice(0, 120) });
    },
  );

  return app;
}
