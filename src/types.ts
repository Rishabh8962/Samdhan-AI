export type LanguageCode = 'hi' | 'en' | 'hi-en';

export type ComplaintStatus = 'Open' | 'Under Investigation' | 'Resolved' | 'Reopened';

export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ClusterStatus =
  | 'Active Hotspot'
  | 'Root Cause Identified'
  | 'Intervention Active'
  | 'Stabilized';

export type VerificationStatus =
  | 'Awaiting Review'
  | 'Confirmed'
  | 'Partially Confirmed'
  | 'Rejected'
  | 'Further Investigation Required'
  | 'Under Verification'
  | 'Verified';

export type InterventionStatus =
  | 'Identified'
  | 'Awaiting Review'
  | 'Approved'
  | 'Under Investigation'
  | 'Action Planned'
  | 'In Progress'
  | 'Completed'
  | 'Monitoring'
  | 'Verified'
  | 'Reopened'
  | 'Rejected'
  | 'Dismissed';

export type UserRole =
  | 'Super Administrator'
  | 'State Administrator'
  | 'Department Administrator'
  | 'District Officer'
  | 'Data Analyst'
  | 'Auditor';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentScope: string;
  districtScope: string;
  active: boolean;
  createdAt: string;
  passwordHash?: string;
}

export interface AuthSession {
  token: string;
  user: Omit<UserAccount, 'passwordHash'>;
  expiresAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resource: string;
  outcome: 'ALLOWED' | 'DENIED' | 'ERROR';
  details: string;
}

export interface ExtractedEntities {
  infrastructureAsset: string;
  problemType: string;
  locationDetail: string;
  recurringSignal: boolean;
  mentionedDates: string[];
}

export interface ReopeningEvent {
  date: string;
  reason: string;
  previousClosureNote: string;
}

export type ResolutionQualityFlag =
  | 'Effective'
  | 'Needs Review'
  | 'Potentially Ineffective'
  | 'Unverified Closure'
  | 'Not Yet Closed';

export interface ResolutionQualityAssessment {
  complaintId: string;
  helplineRef: string;
  district: string;
  department: string;
  category: string;
  score: number; // 0-100
  flag: ResolutionQualityFlag;
  closureDate?: string;
  resolutionDescription?: string;
  reopenCount: number;
  subsequentSimilarCount: number;
  daysBetweenClosureAndRecurrence?: number;
  factors: string[];
  methodologyNote: string;
  officerReviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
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
  subcategory?: string;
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
  analysisMode?: 'gemini-live' | 'bilingual-local-fallback' | 'seeded-demo';
  closedAt?: string;
  resolutionDescription?: string;
  reopeningHistory?: ReopeningEvent[];
  inspectionEvidenceAttached?: boolean;
  resolutionQualityScore?: number;
  resolutionQualityFlag?: ResolutionQualityFlag;
}

export interface WeeklyClusterPoint {
  week: string;
  count: number;
  repeatCount: number;
}

export interface VerificationRecord {
  id: string;
  timestamp: string;
  officerName: string;
  officerRole: string;
  previousStatus: VerificationStatus;
  newStatus: VerificationStatus;
  comment: string;
  evidenceNote?: string;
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
  // Module 5 & 11 Explainability & Verification Fields
  confidenceLevel?: 'High' | 'Medium' | 'Low';
  confidenceExplanation?: string;
  alternativeExplanations?: string[];
  missingEvidence?: string[];
  verificationSteps?: string[];
  verificationStatus?: VerificationStatus;
  verificationHistory?: VerificationRecord[];
  observedFacts?: string[];
  aiDetectedPatterns?: string[];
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
  deadline?: string;
  monitoringPeriodDays?: number;
  verificationMethod?: string;
  expectedOutcome?: string;
  fieldNotes: FieldNote[];
  baselineWeeklyComplaints: number;
  postInterventionWeeklyComplaints: number;
  repeatReductionPct: number;
  preventedComplaintsEst: number;
}

export interface TaxonomyEntry {
  id: string;
  version: string;
  department: string;
  service: string;
  category: string;
  subcategory: string;
  complaintType: string;
  possibleRootCauses: string[];
  legacyAliases: string[];
  updatedAt: string;
}

export interface ImportJobRecord {
  id: string;
  fileName: string;
  format: 'CSV' | 'JSON';
  importedAt: string;
  importedBy: string;
  totalRows: number;
  acceptedRows: number;
  duplicateRows: number;
  rejectedRows: number;
  piiRedactedCount: number;
  status: 'Completed' | 'Completed with Warnings' | 'Failed';
  errors: string[];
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
  ineffectiveClosureCount?: number;
}

export interface IntelligenceAlert {
  id: string;
  type: 'anomaly' | 'repeat_cluster' | 'intervention_impact' | 'resolution_quality';
  severity: SeverityLevel;
  title: string;
  description: string;
  district: string;
  department: string;
  timestamp: string;
  clusterId?: string;
  methodology?: string;
  confidenceNote?: string;
  suggestedInvestigation?: string;
  reviewStatus?: string;
}

export interface DashboardKPIs {
  totalComplaintsAnalyzed: number;
  uniqueComplaintClusters: number;
  repeatComplaintPercentage: number;
  repeatComplaintsCount: number;
  potentialRootCausesCount: number;
  verifiedRootCausesCount: number;
  emergingHotspotsCount: number;
  highPriorityUnresolvedCount: number;
  resolutionQualityWarningsCount: number;
  recommendationsAwaitingReview: number;
  preventiveActionsInProgress: number;
  completedInterventions: number;
  interventionsAwaitingVerification: number;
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
  sortBy?: 'date_desc' | 'date_asc' | 'repeat_desc' | 'severity_desc';
  page?: number;
  pageSize?: number;
}

export interface RelatedComplaintMatch {
  complaint: ComplaintRecord;
  similarityPct: number;
  matchReason: string;
  sharedCharacteristics?: string[];
  locationRelationship?: string;
  timeRelationship?: string;
  serviceRelationship?: string;
  confidenceNote?: string;
}

export interface ComplaintDetailResponse {
  complaint: ComplaintRecord;
  cluster: GrievanceCluster | null;
  resolutionAssessment: ResolutionQualityAssessment;
  relatedComplaints: RelatedComplaintMatch[];
}

export interface SemanticSearchResultItem {
  complaint: ComplaintRecord;
  similarityPct: number;
  matchMode: 'gemini-embedding' | 'hybrid-semantic';
}

export interface AnalyticsEvaluationResponse {
  dataDisclaimer: string;
  aiEvaluation: {
    observationPeriod: string;
    sampleSize: number;
    classificationPrecision: number;
    classificationRecall: number;
    classificationF1: number;
    duplicateDetectionPrecision: number;
    duplicateDetectionRecall: number;
    rootCauseAcceptanceRate: number;
    falsePositiveRate: number;
    falseNegativeRate: number;
    byLanguage: Array<{
      language: string;
      sampleCount: number;
      precision: number;
      recall: number;
      f1: number;
    }>;
  };
  operationalEvaluation: {
    totalComplaintsAnalyzed: number;
    recurringClustersDetected: number;
    repeatComplaintRate: number;
    verifiedRootCauses: number;
    avgDetectionLatencyHours: number;
    interventionApprovalRate: number;
    interventionCompletionRate: number;
    reopenedInterventionRate: number;
    postInterventionRepeatReductionPct: number;
    resolutionQualityAvgScore: number;
    ineffectiveClosuresFlagged: number;
  };
  pilotStages: Array<{
    stage: string;
    title: string;
    status: 'Completed' | 'Active (Demo Shadow Mode)' | 'Planned';
    scope: string;
    summary: string;
  }>;
}
