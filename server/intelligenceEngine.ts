import type {
  ComplaintFilterParams,
  ComplaintRecord,
  DailyTrendPoint,
  DashboardResponse,
  DepartmentMetric,
  DistrictHotspotMetric,
  GrievanceCluster,
  IntelligenceAlert,
  MapProblemLocation,
  PreventiveIntervention,
  RelatedComplaintMatch,
  SeverityLevel,
} from '../src/types';

export interface DistrictCoord {
  district: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  region: string;
}

export const MP_DISTRICT_COORDS: DistrictCoord[] = [
  { district: 'Gwalior', x: 256, y: 88, lat: 26.2183, lng: 78.1828, region: 'Chambal-Gwalior' },
  { district: 'Sagar', x: 312, y: 198, lat: 23.8388, lng: 78.7378, region: 'Bundelkhand' },
  { district: 'Satna', x: 438, y: 162, lat: 24.6005, lng: 80.8322, region: 'Vindhya' },
  { district: 'Rewa', x: 486, y: 156, lat: 24.5362, lng: 81.3037, region: 'Vindhya' },
  { district: 'Vidisha', x: 266, y: 222, lat: 23.5251, lng: 77.8081, region: 'Central MP' },
  { district: 'Bhopal', x: 242, y: 246, lat: 23.2599, lng: 77.4126, region: 'Central MP' },
  { district: 'Sehore', x: 214, y: 268, lat: 23.2030, lng: 77.0844, region: 'Central MP' },
  { district: 'Ujjain', x: 142, y: 254, lat: 23.1765, lng: 75.7885, region: 'Malwa' },
  { district: 'Dewas', x: 184, y: 286, lat: 22.9676, lng: 76.0534, region: 'Malwa' },
  { district: 'Indore', x: 152, y: 298, lat: 22.7196, lng: 75.8577, region: 'Malwa' },
  { district: 'Jabalpur', x: 374, y: 258, lat: 23.1815, lng: 79.9864, region: 'Mahakoshal' },
  { district: 'Chhindwara', x: 316, y: 336, lat: 22.0574, lng: 78.9382, region: 'Mahakoshal' },
];

const MP_LOCALITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Kheri: { lat: 23.0281, lng: 77.0185 },
  'Brijish Nagar': { lat: 23.0652, lng: 76.9688 },
  Amlaha: { lat: 23.1324, lng: 76.8952 },
  Kothri: { lat: 23.0598, lng: 76.7621 },
  Diwadiya: { lat: 23.0044, lng: 77.0492 },
  Barodiya: { lat: 24.0512, lng: 78.3291 },
  Agasod: { lat: 24.1842, lng: 78.1873 },
  Semra: { lat: 24.0122, lng: 78.4041 },
  Dhera: { lat: 24.6615, lng: 81.8721 },
  'Scheme 78 Sector B': { lat: 22.7654, lng: 75.8942 },
  'Niranjanpur Square': { lat: 22.7741, lng: 75.8975 },
  'Sukhliya Main Lane': { lat: 22.7589, lng: 75.8752 },
  'Scheme 78 Sector A': { lat: 22.7688, lng: 75.8904 },
  Jaso: { lat: 24.4882, lng: 80.5214 },
  Rahikwara: { lat: 24.5391, lng: 80.6295 },
  Kathaha: { lat: 24.3198, lng: 80.9854 },
  Atarikhejda: { lat: 23.6812, lng: 78.0815 },
  Tyonda: { lat: 23.7945, lng: 78.0211 },
  Kolar: { lat: 23.1686, lng: 77.4192 },
  Majholi: { lat: 23.4922, lng: 79.9214 },
  Chandameta: { lat: 22.1892, lng: 78.7421 },
  Thathipur: { lat: 26.2155, lng: 78.2041 },
  Panbihar: { lat: 23.3142, lng: 75.7741 },
  Pipalrawan: { lat: 22.9142, lng: 76.3821 },
  'New Market Link Road': { lat: 23.2358, lng: 77.3998 },
  Semariya: { lat: 24.8012, lng: 81.1488 },
};

export const REFERENCE_DATE_MS = new Date('2026-11-30T23:59:59Z').getTime();

/**
 * Redacts personally identifiable information (Indian mobile numbers, Aadhaar-like
 * 12-digit numbers, and email addresses) before surfacing records to analysts.
 */
export function maskPII(input: string): string {
  if (!input) return '';
  let masked = input;
  // Redact email addresses
  masked = masked.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    '[REDACTED_EMAIL]',
  );
  // Redact 12-digit Aadhaar numbers (with optional spaces or hyphens)
  masked = masked.replace(
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    (match) => `XXXX-XXXX-${match.replace(/\D/g, '').slice(-4)}`,
  );
  // Redact 10-digit Indian mobile numbers with optional +91 / 0 prefix
  masked = masked.replace(
    /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      return `***-***-${digits.slice(-4)}`;
    },
  );
  return masked;
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 4) return '***-***-0000';
  return `***-***-${digits.slice(-4)}`;
}

/**
 * Standard cosine similarity between two numeric vectors.
 * Returns 0 if vectors are empty or length-mismatched.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

const BILINGUAL_CONCEPT_MAP: Array<[string, string[]]> = [
  ['water', ['पानी', 'पेयजल', 'हैंडपंप', 'नल', 'बोरवेल', 'टैंकर', 'drinking water', 'water supply', 'handpump', 'borewell', 'pipeline', 'tanker']],
  ['electricity', ['बिजली', 'ट्रांसफार्मर', 'वोल्टेज', 'कटौती', 'विद्युत', 'transformer', 'power cut', 'voltage', 'outage', 'feeder']],
  ['roads', ['सड़क', 'गड्ढे', 'नाली', 'जलभराव', 'रोड', 'road', 'pothole', 'drainage', 'waterlogging', 'culvert', 'highway']],
  ['health', ['अस्पताल', 'दवा', 'डॉक्टर', 'स्वास्थ्य', 'पीएचसी', 'hospital', 'doctor', 'medicine', 'phc', 'clinic', 'ambulance']],
  ['pds', ['राशन', 'पीडीएस', 'अनाज', 'बायोमेट्रिक', 'कोटा', 'ration', 'pds', 'biometric', 'wheat', 'fair price', 'grain']],
  ['revenue', ['नामांतरण', 'खसरा', 'पटवारी', 'जमीन', 'सीमांकन', 'mutation', 'khasra', 'patwari', 'land', 'revenue', 'boundary']],
  ['education', ['स्कूल', 'शिक्षक', 'विद्यालय', 'मध्याह्न', 'school', 'teacher', 'mid-day', 'classroom', 'scholarship']],
  ['municipal', ['कचरा', 'सफाई', 'स्ट्रीट लाइट', 'सीवर', 'garbage', 'sanitation', 'street light', 'sewer', 'waste']],
];

export function extractSemanticConceptTags(text: string): string[] {
  const lower = text.toLowerCase();
  const tags: string[] = [];
  for (const [concept, keywords] of BILINGUAL_CONCEPT_MAP) {
    if (keywords.some((kw) => lower.includes(kw))) {
      tags.push(concept);
    }
  }
  return tags;
}

export function lexicalBilingualScore(
  queryText: string,
  complaint: Pick<
    ComplaintRecord,
    | 'originalText'
    | 'translatedText'
    | 'normalizedText'
    | 'aiSummary'
    | 'department'
    | 'category'
    | 'district'
    | 'semanticConceptTags'
  >,
): number {
  const qLower = queryText.toLowerCase().trim();
  if (!qLower) return 0;

  const queryConcepts = extractSemanticConceptTags(qLower);
  const complaintText = `${complaint.originalText} ${complaint.translatedText} ${complaint.normalizedText} ${complaint.aiSummary} ${complaint.category} ${complaint.department} ${complaint.district}`.toLowerCase();

  let conceptScore = 0;
  if (queryConcepts.length > 0 && complaint.semanticConceptTags.length > 0) {
    const overlap = queryConcepts.filter((c) =>
      complaint.semanticConceptTags.includes(c),
    ).length;
    conceptScore = overlap / Math.max(queryConcepts.length, complaint.semanticConceptTags.length);
  }

  const tokens = qLower
    .split(/[\s,।.!?/()-]+/)
    .filter((t) => t.length >= 2);
  let tokenMatches = 0;
  for (const tok of tokens) {
    if (complaintText.includes(tok)) {
      tokenMatches++;
    }
  }
  const tokenScore = tokens.length > 0 ? tokenMatches / tokens.length : 0;

  return Math.min(1, conceptScore * 0.65 + tokenScore * 0.35);
}

/**
 * Computes population Z-score for anomaly detection on recent complaint counts
 * compared against historical daily/weekly baselines.
 */
export function computeZScore(currentCount: number, historicalCounts: number[]): number {
  if (historicalCounts.length === 0) return 0;
  const mean =
    historicalCounts.reduce((sum, val) => sum + val, 0) / historicalCounts.length;
  const variance =
    historicalCounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) /
    historicalCounts.length;
  const stdDev = Math.sqrt(variance);
  if (stdDev === 0) {
    return currentCount > mean ? 2.5 : 0;
  }
  return Number(((currentCount - mean) / stdDev).toFixed(2));
}

export function calculateRepeatMetrics(complaints: ComplaintRecord[]): {
  total: number;
  repeatCount: number;
  repeatPercentage: number;
  reopenedCount: number;
} {
  const total = complaints.length;
  if (total === 0) {
    return { total: 0, repeatCount: 0, repeatPercentage: 0, reopenedCount: 0 };
  }
  const repeatCount = complaints.filter((c) => c.isRepeat).length;
  const reopenedCount = complaints.filter((c) => c.status === 'Reopened').length;
  const repeatPercentage = Number(((repeatCount / total) * 100).toFixed(1));
  return { total, repeatCount, repeatPercentage, reopenedCount };
}

export function filterComplaints(
  complaints: ComplaintRecord[],
  filters: ComplaintFilterParams,
  nowMs: number = REFERENCE_DATE_MS,
): ComplaintRecord[] {
  return complaints.filter((c) => {
    if (filters.department && filters.department !== 'All' && c.department !== filters.department) {
      return false;
    }
    if (filters.district && filters.district !== 'All' && c.district !== filters.district) {
      return false;
    }
    if (filters.category && filters.category !== 'All' && c.category !== filters.category) {
      return false;
    }
    if (filters.status && filters.status !== 'All' && c.status !== filters.status) {
      return false;
    }
    if (filters.repeatOnly && !c.isRepeat && c.status !== 'Reopened') {
      return false;
    }
    if (filters.clusterId && c.clusterId !== filters.clusterId) {
      return false;
    }
    if (filters.timeframeDays && filters.timeframeDays > 0) {
      const regMs = new Date(c.registeredAt).getTime();
      const cutoff = nowMs - filters.timeframeDays * 24 * 60 * 60 * 1000;
      if (regMs < cutoff) return false;
    }
    if (filters.dateFrom) {
      const fromMs = new Date(filters.dateFrom).getTime();
      if (new Date(c.registeredAt).getTime() < fromMs) return false;
    }
    if (filters.dateTo) {
      const toMs = new Date(filters.dateTo).getTime() + 24 * 60 * 60 * 1000;
      if (new Date(c.registeredAt).getTime() > toMs) return false;
    }
    if (filters.search && filters.search.trim().length > 0) {
      const q = filters.search.toLowerCase().trim();
      const haystack = [
        c.helplineRef,
        c.originalText,
        c.normalizedText,
        c.translatedText,
        c.aiSummary,
        c.district,
        c.blockOrWard,
        c.villageOrLocality,
        c.department,
        c.category,
        c.service,
        c.entities.infrastructureAsset,
        c.entities.problemType,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) {
        // Also allow bilingual concept match so searching "water" matches "पानी"
        const qConcepts = extractSemanticConceptTags(q);
        const hasConcept = qConcepts.some((tag) => c.semanticConceptTags.includes(tag));
        if (!hasConcept) return false;
      }
    }
    return true;
  });
}

export function findSimilarComplaints(
  targetEmbedding: number[] | undefined,
  targetText: string,
  targetTags: string[],
  candidates: ComplaintRecord[],
  excludeId?: string,
  limit = 5,
): RelatedComplaintMatch[] {
  const scored: RelatedComplaintMatch[] = [];

  for (const cand of candidates) {
    if (excludeId && cand.id === excludeId) continue;

    let vectorSim = 0;
    if (
      targetEmbedding &&
      cand.embedding &&
      targetEmbedding.length > 0 &&
      targetEmbedding.length === cand.embedding.length
    ) {
      vectorSim = Math.max(0, cosineSimilarity(targetEmbedding, cand.embedding));
    }

    const lexSim = lexicalBilingualScore(targetText, cand);
    const tagOverlap =
      targetTags.length > 0 && cand.semanticConceptTags.length > 0
        ? targetTags.filter((t) => cand.semanticConceptTags.includes(t)).length /
          Math.max(targetTags.length, cand.semanticConceptTags.length)
        : 0;

    const combined =
      vectorSim > 0 ? vectorSim * 0.65 + lexSim * 0.2 + tagOverlap * 0.15 : lexSim * 0.55 + tagOverlap * 0.45;
    const similarityPct = Math.min(99, Math.max(12, Math.round(combined * 100)));

    if (similarityPct >= 35) {
      const sharedTags = targetTags.filter((t) => cand.semanticConceptTags.includes(t));
      const matchReason =
        vectorSim >= 0.72
          ? `High cross-lingual semantic alignment (${sharedTags.join(', ') || cand.category})`
          : sharedTags.length > 0
            ? `Shared root-cause domain: ${sharedTags.join(', ')} in ${cand.district}`
            : `Related ${cand.department} pattern`;

      scored.push({
        complaint: cand,
        similarityPct,
        matchReason,
      });
    }
  }

  return scored.sort((a, b) => b.similarityPct - a.similarityPct).slice(0, limit);
}

function severityFromMetrics(count: number, repeatRate: number, anomalyScore: number): SeverityLevel {
  if (anomalyScore >= 2.2 || (count >= 4 && repeatRate >= 65)) return 'Critical';
  if (anomalyScore >= 1.5 || repeatRate >= 50) return 'High';
  if (count >= 2 || repeatRate >= 30) return 'Medium';
  return 'Low';
}

export function buildDashboardAggregation(
  allComplaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  interventions: PreventiveIntervention[],
  filters: ComplaintFilterParams,
  nowMs: number = REFERENCE_DATE_MS,
): DashboardResponse {
  const filteredComplaints = filterComplaints(allComplaints, filters, nowMs);
  const filteredClusterIds = new Set(
    filteredComplaints.map((c) => c.clusterId).filter((id): id is string => Boolean(id)),
  );

  const activeClusters = clusters.filter((cl) => {
    if (filters.department && filters.department !== 'All' && cl.department !== filters.department) {
      return false;
    }
    if (filters.district && filters.district !== 'All' && cl.district !== filters.district) {
      return false;
    }
    if (filters.category && filters.category !== 'All' && cl.category !== filters.category) {
      return false;
    }
    return filteredComplaints.length === allComplaints.length || filteredClusterIds.has(cl.id);
  });

  const filteredInterventions = interventions.filter((iv) => {
    if (filters.department && filters.department !== 'All' && iv.department !== filters.department) {
      return false;
    }
    if (filters.district && filters.district !== 'All' && iv.district !== filters.district) {
      return false;
    }
    return true;
  });

  const repeatMetrics = calculateRepeatMetrics(filteredComplaints);
  const emergingHotspots = activeClusters.filter((cl) => cl.isAnomaly || cl.anomalyZScore >= 1.8);
  const highPriorityUnresolved = activeClusters.filter(
    (cl) => (cl.severity === 'Critical' || cl.severity === 'High') && cl.status !== 'Stabilized',
  );

  const awaitingReview = filteredInterventions.filter((i) => i.status === 'Awaiting Review').length;
  const inProgress = filteredInterventions.filter((i) => i.status === 'In Progress').length;
  const completedList = filteredInterventions.filter((i) => i.status === 'Completed');
  const avgRepeatReductionPct =
    completedList.length > 0
      ? Number(
          (
            completedList.reduce((acc, item) => acc + item.repeatReductionPct, 0) /
            completedList.length
          ).toFixed(1),
        )
      : 0;

  // Geospatial MP District Metrics
  const mpDistricts: DistrictHotspotMetric[] = MP_DISTRICT_COORDS.map((coord) => {
    const distComplaints = filteredComplaints.filter((c) => c.district === coord.district);
    const distRepeat = distComplaints.filter((c) => c.isRepeat).length;
    const distClusters = activeClusters.filter((cl) => cl.district === coord.district);
    const maxZ = distClusters.reduce((max, cl) => Math.max(max, cl.anomalyZScore), 0);
    const repeatRate =
      distComplaints.length > 0 ? Math.round((distRepeat / distComplaints.length) * 100) : 0;

    // Top department
    const deptCounts: Record<string, number> = {};
    for (const c of distComplaints) {
      deptCounts[c.department] = (deptCounts[c.department] || 0) + 1;
    }
    const topDepartment =
      Object.entries(deptCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'PHE (Drinking Water)';

    return {
      district: coord.district,
      x: coord.x,
      y: coord.y,
      lat: coord.lat,
      lng: coord.lng,
      region: coord.region,
      totalComplaints: distComplaints.length,
      repeatComplaints: distRepeat,
      repeatRate,
      activeClusters: distClusters.length,
      anomalyScore: Number(maxZ.toFixed(2)),
      topDepartment,
      severity: severityFromMetrics(distComplaints.length, repeatRate, maxZ),
    };
  });

  // Real problem locations across Madhya Pradesh blocks, wards, and villages
  const problemLocations: MapProblemLocation[] = filteredComplaints.map((c, idx) => {
    const distCoord =
      MP_DISTRICT_COORDS.find((d) => d.district === c.district) ?? MP_DISTRICT_COORDS[5];
    const locCoord = MP_LOCALITY_COORDS[c.villageOrLocality];
    // Deterministic small offset if multiple complaints share a district center
    const offsetLat = ((idx % 5) - 2) * 0.012;
    const offsetLng = (((idx * 3) % 5) - 2) * 0.014;
    return {
      id: c.id,
      helplineRef: c.helplineRef,
      title: `${c.villageOrLocality}, ${c.blockOrWard}`,
      district: c.district,
      locality: `${c.villageOrLocality} (${c.blockOrWard})`,
      department: c.department,
      category: c.category,
      severity: c.severity,
      isRepeat: c.isRepeat,
      repeatCount: c.repeatCount,
      lat: locCoord ? locCoord.lat : Number((distCoord.lat + offsetLat).toFixed(4)),
      lng: locCoord ? locCoord.lng : Number((distCoord.lng + offsetLng).toFixed(4)),
      summary: c.aiSummary,
      clusterId: c.clusterId,
    };
  });

  // Daily trend series (last 14 buckets across active timeframe)
  const spanDays = filters.timeframeDays && filters.timeframeDays > 0 ? Math.min(filters.timeframeDays, 30) : 21;
  const dailyTrend: DailyTrendPoint[] = [];
  const countsHistory: number[] = [];

  for (let i = spanDays - 1; i >= 0; i--) {
    const dayStart = new Date(nowMs - i * 24 * 60 * 60 * 1000);
    const dateKey = dayStart.toISOString().slice(0, 10);
    const label = dayStart.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    const dayRecords = filteredComplaints.filter((c) => c.registeredAt.slice(0, 10) === dateKey);
    const total = dayRecords.length;
    const repeat = dayRecords.filter((c) => c.isRepeat).length;
    const z = computeZScore(total, countsHistory.slice(-7));
    countsHistory.push(total);
    const baseline =
      countsHistory.length > 1
        ? Number(
            (
              countsHistory.slice(0, -1).reduce((s, v) => s + v, 0) /
              Math.max(1, countsHistory.length - 1)
            ).toFixed(1),
          )
        : total;

    dailyTrend.push({
      date: dateKey,
      label,
      total,
      repeat,
      baseline,
      isAnomaly: total >= 3 && z >= 1.6,
    });
  }

  // Department Performance Metrics
  const allDepts = Array.from(new Set(allComplaints.map((c) => c.department)));
  const departmentMetrics: DepartmentMetric[] = allDepts
    .map((dept) => {
      const deptRows = filteredComplaints.filter((c) => c.department === dept);
      const total = deptRows.length;
      const repeat = deptRows.filter((c) => c.isRepeat).length;
      const resolved = deptRows.filter((c) => c.status === 'Resolved').length;
      const activeIv = filteredInterventions.filter(
        (iv) => iv.department === dept && iv.status === 'In Progress',
      ).length;
      const shortName = dept.split('(')[0].trim();

      return {
        department: dept,
        shortName,
        total,
        repeat,
        repeatRate: total > 0 ? Math.round((repeat / total) * 100) : 0,
        activeInterventions: activeIv,
        resolvedRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      };
    })
    .filter((d) => d.total > 0)
    .sort((a, b) => b.repeat - a.repeat || b.total - a.total);

  // Recent Intelligence Alerts
  const recentAlerts: IntelligenceAlert[] = [];
  for (const cl of activeClusters
    .slice()
    .sort((a, b) => b.anomalyZScore - a.anomalyZScore)
    .slice(0, 4)) {
    recentAlerts.push({
      id: `alert-cl-${cl.id}`,
      type: cl.isAnomaly ? 'anomaly' : 'repeat_cluster',
      severity: cl.severity,
      title: cl.isAnomaly
        ? `Surge Anomaly (Z=${cl.anomalyZScore}): ${cl.title}`
        : `Recurring Pattern (${cl.repeatRate}% repeat): ${cl.title}`,
      description: cl.rootCauseSummary,
      district: cl.district,
      department: cl.department,
      timestamp: cl.lastReportedAt,
      clusterId: cl.id,
    });
  }

  for (const iv of completedList.slice(0, 2)) {
    recentAlerts.push({
      id: `alert-iv-${iv.id}`,
      type: 'intervention_impact',
      severity: 'Medium',
      title: `Impact Verified (-${iv.repeatReductionPct}% repeat): ${iv.title}`,
      description: `Weekly complaints dropped from ${iv.baselineWeeklyComplaints} to ${iv.postInterventionWeeklyComplaints} after preventive completion.`,
      district: iv.district,
      department: iv.department,
      timestamp: iv.completedAt ?? iv.createdAt,
      clusterId: iv.clusterId,
    });
  }

  recentAlerts.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  return {
    kpis: {
      totalComplaintsAnalyzed: repeatMetrics.total,
      uniqueComplaintClusters: activeClusters.length,
      repeatComplaintPercentage: repeatMetrics.repeatPercentage,
      repeatComplaintsCount: repeatMetrics.repeatCount,
      potentialRootCausesCount: activeClusters.filter((c) => Boolean(c.rootCauseSummary)).length,
      emergingHotspotsCount: emergingHotspots.length,
      highPriorityUnresolvedCount: highPriorityUnresolved.length,
      recommendationsAwaitingReview: awaitingReview,
      preventiveActionsInProgress: inProgress,
      completedInterventions: completedList.length,
      avgRepeatReductionPct,
    },
    mpDistricts,
    problemLocations,
    dailyTrend,
    departmentMetrics,
    recentAlerts: recentAlerts.slice(0, 6),
    filterOptions: {
      departments: allDepts.sort(),
      districts: MP_DISTRICT_COORDS.map((d) => d.district).sort(),
      categories: Array.from(new Set(allComplaints.map((c) => c.category))).sort(),
    },
    dataLabel: 'CM Helpline 181 MP Intelligence Store (Demonstration + Live Analyzed Records)',
  };
}
