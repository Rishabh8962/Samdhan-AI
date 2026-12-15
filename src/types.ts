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

// ---------------------------------------------------------------------------
// SAMADHAN AI 2.0 DOMAIN TYPES (Modules 2-12)
// ---------------------------------------------------------------------------

export interface CopilotCitation {
  refId: string;
  recordType: 'Complaint' | 'Cluster' | 'Intervention';
  district: string;
  department: string;
  snippet: string;
  verificationTag: 'Observed Fact' | 'AI Hypothesis' | 'Officer Verified';
}

export interface CopilotResponse {
  query: string;
  language: 'en' | 'hi';
  answer: string;
  mode: 'gemini-interactions-grounded' | 'authorized-db-synthesis';
  authorizedScope: string;
  dateRange: string;
  recordCountAnalyzed: number;
  sources: string[];
  citations: CopilotCitation[];
  recommendedActions: string[];
  uncertaintyNote: string;
  generatedAt: string;
}

export interface MpDistrictBoundaryFeature {
  type: 'Feature';
  properties: {
    district: string;
    region: string;
    division: string;
  };
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface DigitalTwinInfrastructureAsset {
  id: string;
  name: string;
  district: string;
  serviceLayer: string;
  department: string;
  lat: number;
  lng: number;
  linkedComplaints: number;
  repeatRate: number;
  severity: SeverityLevel;
  clusterId: string | null;
}

export interface DigitalTwinSnapshot {
  windowLabel: string;
  daysOffset: number;
  totalComplaints: number;
  repeatComplaints: number;
  byDistrict: Record<string, { total: number; repeat: number; repeatRate: number }>;
}

export interface DigitalTwinResponse {
  boundaryLicenseNote: string;
  privacyNotice: string;
  boundariesGeoJson: {
    type: 'FeatureCollection';
    features: MpDistrictBoundaryFeature[];
  };
  serviceLayers: string[];
  districts: DistrictHotspotMetric[];
  heatmapCells: Array<{
    lat: number;
    lng: number;
    weight: number;
    district: string;
    department: string;
    category: string;
  }>;
  infrastructureAssets: DigitalTwinInfrastructureAsset[];
  historicalSnapshots: DigitalTwinSnapshot[];
}

export interface ForecastPoint {
  period: string;
  actual?: number;
  projected: number;
  lower80: number;
  upper80: number;
  lower95: number;
  upper95: number;
  isForecast: boolean;
}

export interface DistrictRiskIndicator {
  district: string;
  region: string;
  current30dCount: number;
  projectedNext14dCount: number;
  repeatRatePct: number;
  anomalyZScore: number;
  riskTier: 'Critical' | 'Elevated' | 'Moderate' | 'Low';
  primaryDriver: string;
  estimatedConfidencePct: number;
}

export interface PredictiveAnalyticsResponse {
  estimationDisclaimer: string;
  methodology: string;
  horizonDays: number;
  forecastSeries: ForecastPoint[];
  seasonalPatterns: Array<{
    season: string;
    months: string;
    dominantCategories: string[];
    relativeLoadIndex: number;
    explanation: string;
  }>;
  emergingIssues: Array<{
    id: string;
    title: string;
    district: string;
    department: string;
    velocityChangePct: number;
    zScore: number;
    signalType: string;
  }>;
  districtRisks: DistrictRiskIndicator[];
}

export type WhatIfScenarioType =
  | 'increase_maintenance'
  | 'schedule_inspection'
  | 'delay_intervention'
  | 'resolve_top_cluster';

export interface WhatIfSimulationRequest {
  scenario: WhatIfScenarioType;
  district: string;
  department: string;
  intensityPct: number;
  horizonDays: number;
}

export interface WhatIfSimulationResponse {
  simulationDisclaimer: string;
  scenario: WhatIfScenarioType;
  scenarioTitle: string;
  scopeLabel: string;
  assumptions: string[];
  baselineWeeklyComplaints: number;
  simulatedWeeklyComplaints: number;
  baselineRepeatRatePct: number;
  simulatedRepeatRatePct: number;
  estimatedPreventedComplaints: number;
  uncertaintyBounds: {
    optimisticPct: number;
    expectedPct: number;
    conservativePct: number;
  };
  comparisonSeries: Array<{
    week: string;
    baseline: number;
    simulated: number;
    lowerBound: number;
    upperBound: number;
  }>;
}

export type KnowledgeNodeType =
  | 'complaint'
  | 'category'
  | 'department'
  | 'district'
  | 'cluster'
  | 'rootCause'
  | 'intervention';

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  type: KnowledgeNodeType;
  district?: string;
  department?: string;
  clusterId?: string;
  severity?: SeverityLevel;
  confidenceScore?: number;
  meta: Record<string, string | number | boolean>;
}

export interface KnowledgeGraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
  evidence: string;
  confidenceScore: number;
}

export interface KnowledgeGraphResponse {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  stats: {
    totalNodes: number;
    totalEdges: number;
    clustersRepresented: number;
    complaintsSampled: number;
  };
}

export interface DocumentIntelligenceRecord {
  id: string;
  fileName: string;
  mimeType: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  fileSizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  district: string;
  department: string;
  linkedComplaintIds: string[];
  previewDataUrl?: string;
  extractedText: string;
  summary: string;
  evidencePoints: string[];
  ocrMode: 'gemini-multimodal' | 'structured-document-parser';
  verificationStatus: 'Unverified — Requires Officer Review' | 'Verified by Officer' | 'Flagged Discrepancy';
  verifiedBy?: string;
  verifiedAt?: string;
  officerVerificationNote?: string;
}

export interface WorkflowRule {
  id: string;
  name: string;
  enabled: boolean;
  description: string;
  condition: {
    district: string;
    department: string;
    category: string;
    minRepeatCount: number;
    minSeverity: SeverityLevel;
  };
  action: {
    alertSeverity: SeverityLevel;
    assignToRole: UserRole;
    escalationDeadlineHours: number;
    requiresOfficerApproval: boolean;
    notifyChannels: string[];
  };
  createdBy: string;
  createdAt: string;
  lastTriggeredAt?: string;
  triggerCount: number;
}

export interface WorkflowExecutionLog {
  id: string;
  ruleId: string;
  ruleName: string;
  triggeredAt: string;
  matchedComplaintRef: string;
  district: string;
  assignedRole: UserRole;
  escalationDeadlineHours: number;
  approvalStatus: 'Awaiting Approval' | 'Auto-Dispatched' | 'Simulated Test Run';
  actorEmail: string;
}

export interface DepartmentScorecard {
  department: string;
  shortName: string;
  totalGrievances: number;
  repeatComplaints: number;
  repeatComplaintPct: number;
  resolvedPct: number;
  resolutionQualityAvgScore: number;
  ineffectiveClosuresCount: number;
  recurringClustersCount: number;
  verifiedClustersCount: number;
  interventionsTotal: number;
  interventionsCompleted: number;
  interventionCompletionPct: number;
  postInterventionRecurrencePct: number;
  avgRepeatReductionPct: number;
  historicalComparison: {
    priorWindowPct: number;
    currentWindowPct: number;
    deltaPct: number;
  };
}

export interface DepartmentScorecardsResponse {
  methodologyNote: string;
  dataLimitationsNote: string;
  scorecards: DepartmentScorecard[];
}

export interface PublicTransparencyResponse {
  portalDisclaimer: string;
  privacyGuarantee: string;
  methodologyNote: string;
  generatedAt: string;
  statewideSummary: {
    totalAggregatedGrievances: number;
    districtsCovered: number;
    recurringClustersMonitored: number;
    verifiedRootCauses: number;
    activePreventiveActions: number;
    completedInterventions: number;
    avgPostInterventionReductionPct: number;
  };
  districtAggregates: Array<{
    district: string;
    region: string;
    totalGrievances: number;
    repeatRatePct: number;
    activeClusters: number;
    topIssueCategory: string;
  }>;
  categoryBreakdown: Array<{
    category: string;
    count: number;
    sharePct: number;
  }>;
  monthlyTrend: Array<{
    label: string;
    total: number;
    repeat: number;
  }>;
}

export interface ActiveSessionRecord {
  sid: string;
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  districtScope: string;
  issuedAt: string;
  expiresAt: string;
  lastSeenAt: string;
  isDemoSession: boolean;
  revoked: boolean;
}

export interface FailedLoginAttempt {
  id: string;
  timestamp: string;
  email: string;
  reason: string;
  ip: string;
}

export interface SecurityOverviewResponse {
  activeSessions: ActiveSessionRecord[];
  failedAttempts: FailedLoginAttempt[];
  suspiciousIndicators: Array<{
    id: string;
    severity: SeverityLevel;
    indicator: string;
    details: string;
    detectedAt: string;
  }>;
  auditSummary: {
    totalEvents: number;
    allowedEvents: number;
    deniedEvents: number;
    activeSessionCount: number;
    failedLoginCount: number;
  };
}
