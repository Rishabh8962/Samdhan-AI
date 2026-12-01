import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  buildDashboardAggregation,
  cosineSimilarity,
  extractSemanticConceptTags,
  filterComplaints,
  findSimilarComplaints,
  maskPhoneNumber,
  maskPII,
} from './server/intelligenceEngine';
import {
  ingestAnalyzedComplaint,
  loadDatabase,
  saveDatabase,
  updateInterventionRecord,
} from './server/store';
import {
  analyzeMultilingualComplaint,
  embedTextsWithGemini,
  synthesizeClusterRootCause,
} from './server/geminiService';
import type {
  ComplaintRecord,
  PreventiveIntervention,
  SemanticSearchResultItem,
} from './src/types';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Samadhan AI' });
  });

  // MODULE A: Command Center Dashboard aggregation
  app.get('/api/dashboard', (req, res) => {
    const db = loadDatabase();
    const timeframeDays = req.query.timeframeDays
      ? Number(req.query.timeframeDays)
      : undefined;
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

  // MODULE B: Complaint Intelligence Explorer (List + Multi-facet filtering)
  app.get('/api/complaints', (req, res) => {
    const db = loadDatabase();
    const timeframeDays = req.query.timeframeDays
      ? Number(req.query.timeframeDays)
      : undefined;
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
    });

    // Omit raw embedding arrays from list payload for fast UI transport
    const items = filtered.map(({ embedding: _emb, ...rest }) => rest);
    res.json({ complaints: items, total: items.length });
  });

  // Complaint detail + related complaints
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
    ).map((m) => {
      const { embedding: _emb, ...clean } = m.complaint;
      return {
        complaint: clean,
        similarityPct: m.similarityPct,
        matchReason: m.matchReason,
      };
    });

    const { embedding: _emb, ...cleanFound } = found;
    res.json({
      complaint: cleanFound,
      cluster,
      relatedComplaints: related,
    });
  });

  // MODULE C: Semantic Cross-Lingual Search (Hindi <-> English via Gemini Embeddings)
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
      // Embed query and any candidates missing live Gemini embeddings
      const missingIndices: number[] = [];
      const textsToEmbed: string[] = [parsed.data.query];

      candidates.forEach((c, idx) => {
        if (!c.embedding || c.embedding.length <= 16) {
          missingIndices.push(idx);
          textsToEmbed.push(
            c.language === 'en'
              ? `${c.normalizedText} ${c.category}`
              : `${c.translatedText} ${c.normalizedText} ${c.category}`,
          );
        }
      });

      const vectors = await embedTextsWithGemini(textsToEmbed);
      const queryVector = vectors[0];

      if (missingIndices.length > 0) {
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
            matchMode: 'gemini-embedding' as const,
          };
        })
        .filter((r) => r.similarityPct >= 45)
        .sort((a, b) => b.similarityPct - a.similarityPct)
        .slice(0, 12);

      res.json({ results, mode: 'gemini-embedding-2' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Semantic search failed due to upstream API error.';
      res.status(502).json({ error: message });
    }
  });

  // MODULE C: Live Multilingual NLP Ingestion & Clustering
  app.post('/api/complaints', async (req, res) => {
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
      };

      const result = ingestAnalyzedComplaint(newComplaint);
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
  });

  // Clusters endpoints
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
      .map(({ embedding: _emb, ...clean }) => clean);
    const interventions = db.interventions.filter((iv) => iv.clusterId === cluster.id);
    res.json({ cluster, complaints, interventions });
  });

  // Live Gemini Root-Cause Synthesis on a cluster
  app.post('/api/clusters/:id/analyze-root-cause', async (req, res) => {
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
      cluster.status =
        cluster.status === 'Active Hotspot' ? 'Root Cause Identified' : cluster.status;
      cluster.aiAnalyzedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ cluster });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Root-cause synthesis failed.';
      res.status(502).json({ error: message });
    }
  });

  // Preventive Interventions & Impact Measurement endpoints
  app.get('/api/interventions', (req, res) => {
    const db = loadDatabase();
    const status = (req.query.status as string) || 'All';
    const items = db.interventions.filter((iv) =>
      status === 'All' ? true : iv.status === status,
    );
    res.json({ interventions: items });
  });

  app.post('/api/interventions', (req, res) => {
    const schema = z.object({
      clusterId: z.string(),
      title: z.string().min(4),
      actionPlan: z.string().min(8),
      nodalOfficer: z.string().min(2),
      estimatedCostBand: z.string().optional(),
      priority: z.enum(['Critical', 'High', 'Medium']).optional(),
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
      estimatedCostBand: parsed.data.estimatedCostBand || '₹1.5 Lakhs (District Action Plan)',
      status: 'Awaiting Review',
      priority: parsed.data.priority || (cluster.severity === 'Low' ? 'Medium' : cluster.severity),
      createdAt: new Date().toISOString(),
      fieldNotes: [
        {
          id: `fn-${Date.now()}`,
          timestamp: new Date().toISOString(),
          author: 'Samadhan AI Decision Support',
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
    res.status(201).json({ intervention: newIv });
  });

  app.patch('/api/interventions/:id', (req, res) => {
    const schema = z.object({
      status: z.enum(['Awaiting Review', 'In Progress', 'Completed', 'Dismissed']).optional(),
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
    res.json({ intervention: updated });
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Samadhan AI server running on http://0.0.0.0:${port}`);
  });
}

startServer();
