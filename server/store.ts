import fs from 'fs';
import path from 'path';
import type {
  ComplaintRecord,
  GrievanceCluster,
  InterventionStatus,
  PreventiveIntervention,
} from '../src/types';
import {
  SEEDED_CLUSTERS,
  SEEDED_COMPLAINTS,
  SEEDED_INTERVENTIONS,
} from './seedData';
import { computeZScore, findSimilarComplaints } from './intelligenceEngine';

export interface SamadhanDatabase {
  complaints: ComplaintRecord[];
  clusters: GrievanceCluster[];
  interventions: PreventiveIntervention[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'samadhan-store.json');

let memoryCache: SamadhanDatabase | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDatabase(): SamadhanDatabase {
  if (memoryCache) return memoryCache;
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as SamadhanDatabase;
      if (
        Array.isArray(parsed.complaints) &&
        Array.isArray(parsed.clusters) &&
        Array.isArray(parsed.interventions)
      ) {
        memoryCache = parsed;
        return memoryCache;
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  memoryCache = {
    complaints: structuredClone(SEEDED_COMPLAINTS),
    clusters: structuredClone(SEEDED_CLUSTERS),
    interventions: structuredClone(SEEDED_INTERVENTIONS),
  };
  saveDatabase(memoryCache);
  return memoryCache;
}

export function saveDatabase(db: SamadhanDatabase): void {
  memoryCache = db;
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

export function resetDatabaseToSeed(): SamadhanDatabase {
  const fresh: SamadhanDatabase = {
    complaints: structuredClone(SEEDED_COMPLAINTS),
    clusters: structuredClone(SEEDED_CLUSTERS),
    interventions: structuredClone(SEEDED_INTERVENTIONS),
  };
  saveDatabase(fresh);
  return fresh;
}

/**
 * Adds a newly analyzed complaint into the store, links it to the best matching
 * cluster (or forms a new cluster if similar unclustered complaints exist), and
 * recalculates cluster metrics & Z-scores.
 */
export function ingestAnalyzedComplaint(newComplaint: ComplaintRecord): {
  complaint: ComplaintRecord;
  cluster: GrievanceCluster | null;
  relatedCount: number;
} {
  const db = loadDatabase();

  // Find semantically similar complaints across existing store
  const similar = findSimilarComplaints(
    newComplaint.embedding,
    `${newComplaint.originalText} ${newComplaint.translatedText}`,
    newComplaint.semanticConceptTags,
    db.complaints,
    undefined,
    5,
  );

  // Determine cluster assignment: prefer strong semantic match in same department or district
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

  // Fallback: match existing cluster by district + department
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

  // Or create a new cluster if 1+ unclustered similar complaints exist in same district/dept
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
    if (updates.status === 'In Progress' && !iv.startedAt) {
      iv.startedAt = nowIso;
    }
    if (updates.status === 'Completed') {
      if (!iv.startedAt) iv.startedAt = nowIso;
      iv.completedAt = nowIso;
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

      // Update associated cluster status to Stabilized
      const cl = db.clusters.find((c) => c.id === iv.clusterId);
      if (cl) {
        cl.status = 'Stabilized';
      }
    } else if (updates.status === 'In Progress') {
      const cl = db.clusters.find((c) => c.id === iv.clusterId);
      if (cl) {
        cl.status = 'Intervention Active';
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
