import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  AuditLogEntry,
  ComplaintRecord,
  DocumentIntelligenceRecord,
  GrievanceCluster,
  ImportJobRecord,
  InterventionStatus,
  PreventiveIntervention,
  TaxonomyEntry,
  UserAccount,
  VerificationStatus,
  WorkflowExecutionLog,
  WorkflowRule,
} from '../src/types';
import {
  SEEDED_CLUSTERS,
  SEEDED_COMPLAINTS,
  SEEDED_INTERVENTIONS,
} from './seedData';
import {
  SEEDED_AUDIT_LOGS,
  SEEDED_TAXONOMY,
  SEEDED_USERS,
} from './governanceSeed';
import { computeZScore, findSimilarComplaints } from './intelligenceEngine';

export interface ResolutionReviewRecord {
  officerReviewNote: string;
  reviewedBy: string;
  reviewedAt: string;
}

export interface SamadhanDatabase {
  complaints: ComplaintRecord[];
  clusters: GrievanceCluster[];
  interventions: PreventiveIntervention[];
  users: UserAccount[];
  taxonomy: TaxonomyEntry[];
  auditLogs: AuditLogEntry[];
  importJobs: ImportJobRecord[];
  resolutionReviews: Record<string, ResolutionReviewRecord>;
  documents: DocumentIntelligenceRecord[];
  workflows: WorkflowRule[];
  workflowExecutions: WorkflowExecutionLog[];
}

const SEEDED_DOCUMENTS: DocumentIntelligenceRecord[] = [
  {
    id: 'DOC-101',
    fileName: 'Sehore_Kheri_Pump_Inspection_Log.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 18420,
    uploadedAt: '2026-11-26T09:15:00.000Z',
    uploadedBy: 'collector.sehore@mp.gov.in',
    district: 'Sehore',
    department: 'PHE (Drinking Water)',
    linkedComplaintIds: ['CMP-001', 'CMP-002'],
    extractedText:
      'DEMO FIELD REPORT: Inspection at Kheri Overhead Tank & Borewell #3 (Ichhawar Block, Sehore). Submersible starter coil insulation burnt due to 190V-265V evening feeder fluctuation. Two prior patch repairs lasted < 6 days. Recommended permanent 15 kVA AVR installation and distribution feeder load balancing.',
    summary:
      'Field inspection log confirming recurring borewell motor coil burnouts driven by feeder voltage fluctuations in Kheri, Sehore.',
    evidencePoints: [
      'Starter coil thermal damage measured at 3-phase borewell #3',
      'Evening feeder voltage drops below 190V during irrigation peak',
      'Two temporary coil rewindings failed within 6 days',
    ],
    ocrMode: 'structured-document-parser',
    verificationStatus: 'Verified by Officer',
    verifiedBy: 'R.K. Deshmukh, Nodal Officer (District Officer)',
    verifiedAt: '2026-11-26T14:20:00.000Z',
    officerVerificationNote: 'Cross-checked with PHE division logbook #PHE-SEH-44.',
  },
  {
    id: 'DOC-102',
    fileName: 'Sagar_Khurai_100KVA_Feeder_Memo.png',
    mimeType: 'image/png',
    fileSizeBytes: 24110,
    uploadedAt: '2026-11-28T11:40:00.000Z',
    uploadedBy: 'dept.energy@mp.gov.in',
    district: 'Sagar',
    department: 'Energy (MPMKVVCL)',
    linkedComplaintIds: ['CMP-006'],
    extractedText:
      'DEMO OCR EXTRACTION: Substation 33/11 kV Khurai Rural Feeder #4 trip register shows 11 overload trips between 18:00 and 22:30 over 9 days. Transformer oil temperature alarm triggered twice. Needs load split onto parallel 100 KVA unit.',
    summary:
      'Substation trip register scan indicating evening agricultural load exceeding 100 KVA transformer capacity in Khurai, Sagar.',
    evidencePoints: [
      '11 evening overload trips logged on Khurai Feeder #4',
      'Transformer thermal alarm recorded twice in 9 days',
    ],
    ocrMode: 'structured-document-parser',
    verificationStatus: 'Unverified — Requires Officer Review',
  },
];

const SEEDED_WORKFLOWS: WorkflowRule[] = [
  {
    id: 'WF-001',
    name: 'Rural Water Repeat Surge Escalation',
    enabled: true,
    description:
      'Escalate repeat PHE drinking water grievances with >= 2 repeat filings to District Officer within 24 hours.',
    condition: {
      district: 'All',
      department: 'PHE (Drinking Water)',
      category: 'All',
      minRepeatCount: 2,
      minSeverity: 'High',
    },
    action: {
      alertSeverity: 'Critical',
      assignToRole: 'District Officer',
      escalationDeadlineHours: 24,
      requiresOfficerApproval: true,
      notifyChannels: ['District Nodal Portal', 'Department Alert Feed'],
    },
    createdBy: 'ps.samadhan@mp.gov.in',
    createdAt: '2026-11-10T08:00:00.000Z',
    lastTriggeredAt: '2026-11-29T16:10:00.000Z',
    triggerCount: 4,
  },
  {
    id: 'WF-002',
    name: 'Transformer Burnout & Energy Outage Triage',
    enabled: true,
    description:
      'Route Critical Energy & Transformer repeat grievances to Department Administrator for feeder audit within 12 hours.',
    condition: {
      district: 'All',
      department: 'Energy (MPMKVVCL)',
      category: 'All',
      minRepeatCount: 2,
      minSeverity: 'Critical',
    },
    action: {
      alertSeverity: 'Critical',
      assignToRole: 'Department Administrator',
      escalationDeadlineHours: 12,
      requiresOfficerApproval: true,
      notifyChannels: ['Engineering Division Queue', 'State Command Center'],
    },
    createdBy: 'superadmin.samadhan@mp.gov.in',
    createdAt: '2026-11-12T10:30:00.000Z',
    lastTriggeredAt: '2026-11-28T19:05:00.000Z',
    triggerCount: 3,
  },
  {
    id: 'WF-003',
    name: 'Repeat Urban Drainage & Road Audit Rule',
    enabled: true,
    description:
      'Flag Urban Development complaints recurring 3+ times for inspection-evidence verification.',
    condition: {
      district: 'Indore',
      department: 'Urban Development & Municipal',
      category: 'All',
      minRepeatCount: 3,
      minSeverity: 'Medium',
    },
    action: {
      alertSeverity: 'High',
      assignToRole: 'District Officer',
      escalationDeadlineHours: 48,
      requiresOfficerApproval: false,
      notifyChannels: ['Municipal Engineering Cell'],
    },
    createdBy: 'ps.samadhan@mp.gov.in',
    createdAt: '2026-11-18T12:00:00.000Z',
    triggerCount: 2,
  },
];

const SEEDED_WORKFLOW_EXECUTIONS: WorkflowExecutionLog[] = [
  {
    id: 'WFX-901',
    ruleId: 'WF-001',
    ruleName: 'Rural Water Repeat Surge Escalation',
    triggeredAt: '2026-11-29T16:10:00.000Z',
    matchedComplaintRef: 'CM181-2026-84101',
    district: 'Sehore',
    assignedRole: 'District Officer',
    escalationDeadlineHours: 24,
    approvalStatus: 'Awaiting Approval',
    actorEmail: 'system-workflow-engine',
  },
  {
    id: 'WFX-902',
    ruleId: 'WF-002',
    ruleName: 'Transformer Burnout & Energy Outage Triage',
    triggeredAt: '2026-11-28T19:05:00.000Z',
    matchedComplaintRef: 'CM181-2026-84106',
    district: 'Sagar',
    assignedRole: 'Department Administrator',
    escalationDeadlineHours: 12,
    approvalStatus: 'Awaiting Approval',
    actorEmail: 'system-workflow-engine',
  },
];

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION,
);

const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'samadhan-data')
  : path.resolve(process.cwd(), 'data');

function getDbFilePath(): string {
  return process.env.SAMADHAN_STORE_PATH
    ? path.resolve(process.env.SAMADHAN_STORE_PATH)
    : path.join(DATA_DIR, 'samadhan-store.json');
}

let memoryCache: SamadhanDatabase | null = null;
let diskPersistenceWarned = false;

function ensureDataDir(): boolean {
  try {
    const dir = path.dirname(getDbFilePath());
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return true;
  } catch (err) {
    if (!diskPersistenceWarned) {
      diskPersistenceWarned = true;
      console.warn('Samadhan store using in-memory mode (data directory not writable):', err);
    }
    return false;
  }
}

function createSeedDatabase(): SamadhanDatabase {
  return {
    complaints: structuredClone(SEEDED_COMPLAINTS),
    clusters: structuredClone(SEEDED_CLUSTERS),
    interventions: structuredClone(SEEDED_INTERVENTIONS),
    users: structuredClone(SEEDED_USERS),
    taxonomy: structuredClone(SEEDED_TAXONOMY),
    auditLogs: structuredClone(SEEDED_AUDIT_LOGS),
    importJobs: [],
    resolutionReviews: {},
    documents: structuredClone(SEEDED_DOCUMENTS),
    workflows: structuredClone(SEEDED_WORKFLOWS),
    workflowExecutions: structuredClone(SEEDED_WORKFLOW_EXECUTIONS),
  };
}

export function loadDatabase(): SamadhanDatabase {
  if (memoryCache) return memoryCache;
  ensureDataDir();
  const dbFile = getDbFilePath();
  try {
    if (fs.existsSync(dbFile)) {
      const raw = fs.readFileSync(dbFile, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<SamadhanDatabase>;
      // Upgrade older 30-record persisted store if needed
      if (
        Array.isArray(parsed.complaints) &&
        parsed.complaints.length >= 100 &&
        Array.isArray(parsed.clusters) &&
        Array.isArray(parsed.interventions) &&
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.taxonomy)
      ) {
        memoryCache = {
          complaints: parsed.complaints,
          clusters: parsed.clusters,
          interventions: parsed.interventions,
          users: parsed.users,
          taxonomy: parsed.taxonomy,
          auditLogs: Array.isArray(parsed.auditLogs)
            ? parsed.auditLogs
            : structuredClone(SEEDED_AUDIT_LOGS),
          importJobs: Array.isArray(parsed.importJobs) ? parsed.importJobs : [],
          resolutionReviews: parsed.resolutionReviews || {},
          documents: Array.isArray(parsed.documents)
            ? parsed.documents
            : structuredClone(SEEDED_DOCUMENTS),
          workflows: Array.isArray(parsed.workflows)
            ? parsed.workflows
            : structuredClone(SEEDED_WORKFLOWS),
          workflowExecutions: Array.isArray(parsed.workflowExecutions)
            ? parsed.workflowExecutions
            : structuredClone(SEEDED_WORKFLOW_EXECUTIONS),
        };
        return memoryCache;
      }
    }
  } catch {
    // Fallback to fresh seed if unreadable or corrupted
  }
  memoryCache = createSeedDatabase();
  saveDatabase(memoryCache);
  return memoryCache;
}

export function saveDatabase(db: SamadhanDatabase): void {
  memoryCache = db;
  try {
    if (!ensureDataDir()) return;
    fs.writeFileSync(getDbFilePath(), JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    if (!diskPersistenceWarned) {
      diskPersistenceWarned = true;
      console.warn('Samadhan store fell back to in-memory persistence:', err);
    }
  }
}

export function resetDatabaseToSeed(): SamadhanDatabase {
  const fresh = createSeedDatabase();
  saveDatabase(fresh);
  return fresh;
}

export function appendAuditLog(entry: AuditLogEntry): void {
  const db = loadDatabase();
  db.auditLogs.unshift(entry);
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
  saveDatabase(db);
}

export function ingestAnalyzedComplaint(newComplaint: ComplaintRecord): {
  complaint: ComplaintRecord;
  cluster: GrievanceCluster | null;
  relatedCount: number;
} {
  const db = loadDatabase();

  const similar = findSimilarComplaints(
    newComplaint.embedding,
    `${newComplaint.originalText} ${newComplaint.translatedText}`,
    newComplaint.semanticConceptTags,
    db.complaints,
    undefined,
    5,
    {
      district: newComplaint.district,
      registeredAt: newComplaint.registeredAt,
      service: newComplaint.service,
    },
  );

  let assignedClusterId: string | null = newComplaint.clusterId;
  if (!assignedClusterId && similar.length > 0) {
    const bestClustered = similar.find(
      (m) =>
        m.similarityPct >= 58 &&
        m.complaint.clusterId &&
        (m.complaint.department === newComplaint.department ||
          m.complaint.district === newComplaint.district),
    );
    if (bestClustered?.complaint.clusterId) {
      assignedClusterId = bestClustered.complaint.clusterId;
    }
  }

  if (!assignedClusterId) {
    const deptCluster = db.clusters.find(
      (cl) =>
        cl.district === newComplaint.district &&
        cl.department === newComplaint.department,
    );
    if (deptCluster) {
      assignedClusterId = deptCluster.id;
    }
  }

  if (!assignedClusterId) {
    const unclusteredMatch = similar.find(
      (m) =>
        !m.complaint.clusterId &&
        m.similarityPct >= 52 &&
        m.complaint.department === newComplaint.department,
    );
    if (unclusteredMatch) {
      const newClusterId = `CL-${String(db.clusters.length + 1).padStart(3, '0')}`;
      assignedClusterId = newClusterId;
      unclusteredMatch.complaint.clusterId = newClusterId;
      const newCluster: GrievanceCluster = {
        id: newClusterId,
        title: `${newComplaint.district} ${newComplaint.category} Recurring Pattern`,
        department: newComplaint.department,
        category: newComplaint.category,
        district: newComplaint.district,
        blockOrWard: newComplaint.blockOrWard,
        complaintCount: 2,
        repeatComplaintCount:
          (newComplaint.isRepeat ? 1 : 0) + (unclusteredMatch.complaint.isRepeat ? 1 : 0),
        repeatRate: 50,
        anomalyZScore: 1.82,
        isAnomaly: true,
        severity: newComplaint.severity,
        status: 'Active Hotspot',
        rootCauseSummary: newComplaint.aiSummary,
        rootCauseEvidence: [
          `Linked semantically with ${unclusteredMatch.complaint.helplineRef} (${unclusteredMatch.similarityPct}% match).`,
        ],
        recommendedAction: `Inspect ${newComplaint.entities.infrastructureAsset} in ${newComplaint.blockOrWard}, ${newComplaint.district}.`,
        affectedInfrastructure: newComplaint.entities.infrastructureAsset,
        firstReportedAt: unclusteredMatch.complaint.registeredAt,
        lastReportedAt: newComplaint.registeredAt,
        weeklyTrend: [
          { week: 'Nov 09', count: 0, repeatCount: 0 },
          { week: 'Nov 16', count: 0, repeatCount: 0 },
          { week: 'Nov 23', count: 1, repeatCount: unclusteredMatch.complaint.isRepeat ? 1 : 0 },
          { week: 'Nov 30', count: 1, repeatCount: newComplaint.isRepeat ? 1 : 0 },
        ],
        confidenceLevel: 'Medium',
        confidenceExplanation: 'Emerging pattern from 2 linked filings; awaiting officer inspection.',
        verificationStatus: 'Awaiting Review',
        verificationHistory: [],
        observedFacts: [`2 related grievances in ${newComplaint.district}.`],
        aiDetectedPatterns: [`Semantic match (${unclusteredMatch.similarityPct}%) on ${newComplaint.category}.`],
      };
      db.clusters.unshift(newCluster);
    }
  }

  const savedComplaint: ComplaintRecord = {
    ...newComplaint,
    clusterId: assignedClusterId,
  };
  db.complaints.unshift(savedComplaint);

  let matchedCluster: GrievanceCluster | null = null;
  if (assignedClusterId) {
    const cl = db.clusters.find((c) => c.id === assignedClusterId);
    if (cl) {
      const clusterComplaints = db.complaints.filter((c) => c.clusterId === cl.id);
      cl.complaintCount = clusterComplaints.length;
      cl.repeatComplaintCount = clusterComplaints.filter((c) => c.isRepeat).length;
      cl.repeatRate = Number(
        ((cl.repeatComplaintCount / Math.max(1, cl.complaintCount)) * 100).toFixed(1),
      );
      cl.lastReportedAt = savedComplaint.registeredAt;
      if (cl.weeklyTrend.length > 0) {
        const lastWeek = cl.weeklyTrend[cl.weeklyTrend.length - 1];
        lastWeek.count += 1;
        if (savedComplaint.isRepeat) lastWeek.repeatCount += 1;
      }
      const hist = cl.weeklyTrend.slice(0, -1).map((w) => w.count);
      const latest = cl.weeklyTrend[cl.weeklyTrend.length - 1]?.count ?? cl.complaintCount;
      cl.anomalyZScore = computeZScore(latest, hist.length > 0 ? hist : [1, 1, 2]);
      cl.isAnomaly = cl.anomalyZScore >= 1.8;
      matchedCluster = cl;
    }
  }

  saveDatabase(db);
  return {
    complaint: savedComplaint,
    cluster: matchedCluster,
    relatedCount: similar.length,
  };
}

export function verifyClusterHypothesis(
  clusterId: string,
  payload: {
    status: VerificationStatus;
    comment: string;
    evidenceNote?: string;
    correctedRootCause?: string;
    officerName: string;
    officerRole: string;
  },
): GrievanceCluster | null {
  const db = loadDatabase();
  const cl = db.clusters.find((c) => c.id === clusterId);
  if (!cl) return null;

  const previousStatus: VerificationStatus = cl.verificationStatus || 'Awaiting Review';
  cl.verificationStatus = payload.status;
  if (payload.correctedRootCause && payload.correctedRootCause.trim()) {
    cl.rootCauseSummary = payload.correctedRootCause.trim();
  }
  if (payload.status === 'Confirmed' || payload.status === 'Verified') {
    cl.status = cl.status === 'Active Hotspot' ? 'Root Cause Identified' : cl.status;
  }

  if (!cl.verificationHistory) cl.verificationHistory = [];
  cl.verificationHistory.unshift({
    id: `ver-${Date.now()}`,
    timestamp: new Date().toISOString(),
    officerName: payload.officerName,
    officerRole: payload.officerRole,
    previousStatus,
    newStatus: payload.status,
    comment: payload.comment.trim(),
    evidenceNote: payload.evidenceNote?.trim() || undefined,
  });

  saveDatabase(db);
  return cl;
}

export function updateInterventionRecord(
  id: string,
  updates: {
    status?: InterventionStatus;
    nodalOfficer?: string;
    fieldNote?: string;
    postInterventionWeeklyComplaints?: number;
  },
): PreventiveIntervention | null {
  const db = loadDatabase();
  const iv = db.interventions.find((item) => item.id === id);
  if (!iv) return null;

  const nowIso = new Date().toISOString();
  if (updates.nodalOfficer && updates.nodalOfficer.trim()) {
    iv.nodalOfficer = updates.nodalOfficer.trim();
  }

  if (updates.status) {
    iv.status = updates.status;
    if (
      (updates.status === 'In Progress' ||
        updates.status === 'Approved' ||
        updates.status === 'Action Planned') &&
      !iv.startedAt
    ) {
      iv.startedAt = nowIso;
    }
    if (
      updates.status === 'Completed' ||
      updates.status === 'Verified' ||
      updates.status === 'Monitoring'
    ) {
      if (!iv.startedAt) iv.startedAt = nowIso;
      if (!iv.completedAt) iv.completedAt = nowIso;
      const postWeekly =
        typeof updates.postInterventionWeeklyComplaints === 'number'
          ? updates.postInterventionWeeklyComplaints
          : Math.max(0, Math.round(iv.baselineWeeklyComplaints * 0.2));
      iv.postInterventionWeeklyComplaints = postWeekly;
      iv.repeatReductionPct =
        iv.baselineWeeklyComplaints > 0
          ? Math.max(
              0,
              Math.min(
                100,
                Math.round(
                  ((iv.baselineWeeklyComplaints - postWeekly) / iv.baselineWeeklyComplaints) * 100,
                ),
              ),
            )
          : 75;
      iv.preventedComplaintsEst = Math.max(
        1,
        (iv.baselineWeeklyComplaints - postWeekly) * 4,
      );

      const cl = db.clusters.find((c) => c.id === iv.clusterId);
      if (cl) {
        cl.status = 'Stabilized';
      }
    } else if (
      updates.status === 'In Progress' ||
      updates.status === 'Approved' ||
      updates.status === 'Under Investigation' ||
      updates.status === 'Action Planned'
    ) {
      const cl = db.clusters.find((c) => c.id === iv.clusterId);
      if (cl) {
        cl.status = 'Intervention Active';
      }
    } else if (updates.status === 'Reopened') {
      const cl = db.clusters.find((c) => c.id === iv.clusterId);
      if (cl) {
        cl.status = 'Active Hotspot';
      }
    }
  }

  if (updates.fieldNote && updates.fieldNote.trim()) {
    iv.fieldNotes.push({
      id: `fn-${Date.now()}`,
      timestamp: nowIso,
      author: iv.nodalOfficer.split(',')[0] || 'District Nodal Officer',
      note: updates.fieldNote.trim(),
    });
  }

  saveDatabase(db);
  return iv;
}
