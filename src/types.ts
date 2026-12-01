export type LanguageCode = 'hi' | 'en' | 'hi-en';

export type ComplaintStatus = 'Open' | 'Under Investigation' | 'Resolved' | 'Reopened';

export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ClusterStatus =
  | 'Active Hotspot'
  | 'Root Cause Identified'
  | 'Intervention Active'
  | 'Stabilized';

export type InterventionStatus =
  | 'Awaiting Review'
  | 'In Progress'
  | 'Completed'
  | 'Dismissed';

export interface ExtractedEntities {
  infrastructureAsset: string;
  problemType: string;
  locationDetail: string;
  recurringSignal: boolean;
  mentionedDates: string[];
}

export interface ComplaintRecord {
  id: string;
  helplineRef: string;
  registeredAt: string; // ISO date string
  district: string;
  blockOrWard: string;
  villageOrLocality: string;
  department: string;
  category: string;
  service: string;
  language: LanguageCode;
  originalText: string;
  normalizedText: string;
  translatedText: string;
  aiSummary: string;
  entities: ExtractedEntities;
  status: ComplaintStatus;
  isRepeat: boolean;
  repeatCount: number;
  clusterId: string | null;
  maskedCitizenPhone: string;
  citizenHash: string;
  severity: SeverityLevel;
  semanticConceptTags: string[];
  embedding?: number[];
  isDemonstrationData?: boolean;
}

export interface WeeklyClusterPoint {
  week: string;
  count: number;
  repeatCount: number;
}

export interface GrievanceCluster {
  id: string;
  title: string;
  department: string;
  category: string;
  district: string;
  blockOrWard: string;
  complaintCount: number;
  repeatComplaintCount: number;
  repeatRate: number;
  anomalyZScore: number;
  isAnomaly: boolean;
  severity: SeverityLevel;
  status: ClusterStatus;
  rootCauseSummary: string;
  rootCauseEvidence: string[];
  recommendedAction: string;
  affectedInfrastructure: string;
  firstReportedAt: string;
  lastReportedAt: string;
  weeklyTrend: WeeklyClusterPoint[];
  aiAnalyzedAt?: string;
}

export interface FieldNote {
  id: string;
  timestamp: string;
  author: string;
  note: string;
}

export interface PreventiveIntervention {
  id: string;
  clusterId: string;
  clusterTitle: string;
  department: string;
  district: string;
  title: string;
  actionPlan: string;
  nodalOfficer: string;
  estimatedCostBand: string;
  status: InterventionStatus;
  priority: 'Critical' | 'High' | 'Medium';
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  fieldNotes: FieldNote[];
  baselineWeeklyComplaints: number;
  postInterventionWeeklyComplaints: number;
  repeatReductionPct: number;
  preventedComplaintsEst: number;
}

export interface DistrictHotspotMetric {
  district: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  region: string;
  totalComplaints: number;
  repeatComplaints: number;
  repeatRate: number;
  activeClusters: number;
  anomalyScore: number;
  topDepartment: string;
  severity: SeverityLevel;
}

export interface MapProblemLocation {
  id: string;
  helplineRef: string;
  title: string;
  district: string;
  locality: string;
  department: string;
  category: string;
  severity: SeverityLevel;
  isRepeat: boolean;
  repeatCount: number;
  lat: number;
  lng: number;
  summary: string;
  clusterId: string | null;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  total: number;
  repeat: number;
  baseline: number;
  isAnomaly: boolean;
}

export interface DepartmentMetric {
  department: string;
  shortName: string;
  total: number;
  repeat: number;
  repeatRate: number;
  activeInterventions: number;
  resolvedRate: number;
}

export interface IntelligenceAlert {
  id: string;
  type: 'anomaly' | 'repeat_cluster' | 'intervention_impact';
  severity: SeverityLevel;
  title: string;
  description: string;
  district: string;
  department: string;
  timestamp: string;
  clusterId?: string;
}

export interface DashboardKPIs {
  totalComplaintsAnalyzed: number;
  uniqueComplaintClusters: number;
  repeatComplaintPercentage: number;
  repeatComplaintsCount: number;
  potentialRootCausesCount: number;
  emergingHotspotsCount: number;
  highPriorityUnresolvedCount: number;
  recommendationsAwaitingReview: number;
  preventiveActionsInProgress: number;
  completedInterventions: number;
  avgRepeatReductionPct: number;
}

export interface DashboardFilterOptions {
  departments: string[];
  districts: string[];
  categories: string[];
}

export interface DashboardResponse {
  kpis: DashboardKPIs;
  mpDistricts: DistrictHotspotMetric[];
  problemLocations: MapProblemLocation[];
  dailyTrend: DailyTrendPoint[];
  departmentMetrics: DepartmentMetric[];
  recentAlerts: IntelligenceAlert[];
  filterOptions: DashboardFilterOptions;
  dataLabel: string;
}

export interface ComplaintFilterParams {
  search?: string;
  department?: string;
  district?: string;
  category?: string;
  status?: string;
  repeatOnly?: boolean;
  timeframeDays?: number;
  dateFrom?: string;
  dateTo?: string;
  clusterId?: string;
}

export interface RelatedComplaintMatch {
  complaint: ComplaintRecord;
  similarityPct: number;
  matchReason: string;
}

export interface ComplaintDetailResponse {
  complaint: ComplaintRecord;
  cluster: GrievanceCluster | null;
  relatedComplaints: RelatedComplaintMatch[];
}

export interface SemanticSearchResultItem {
  complaint: ComplaintRecord;
  similarityPct: number;
  matchMode: 'gemini-embedding' | 'hybrid-semantic';
}
