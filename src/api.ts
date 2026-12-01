import type {
  AnalyticsEvaluationResponse,
  AuditLogEntry,
  AuthSession,
  ComplaintDetailResponse,
  ComplaintFilterParams,
  ComplaintRecord,
  DashboardResponse,
  GrievanceCluster,
  ImportJobRecord,
  InterventionStatus,
  PreventiveIntervention,
  ResolutionQualityAssessment,
  SemanticSearchResultItem,
  TaxonomyEntry,
  UserAccount,
  UserRole,
  VerificationStatus,
} from './types';

let authTokenMemory: string | null = null;

export function setAuthToken(token: string | null) {
  authTokenMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenMemory;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (authTokenMemory) {
    headers.Authorization = `Bearer ${authTokenMemory}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export function fetchAuthStatus(): Promise<{
  envPasscodeConfigured: boolean;
  hasClaimedPassword: boolean;
  demoAccounts: Array<Omit<UserAccount, 'passwordHash'>>;
}> {
  return requestJson('/api/auth/status');
}

export function createDemoSession(
  role: UserRole,
  districtScope?: string,
): Promise<AuthSession> {
  return requestJson<AuthSession>('/api/auth/demo-session', {
    method: 'POST',
    body: JSON.stringify({ role, districtScope }),
  });
}

export function loginWithCredentials(payload: {
  email: string;
  password: string;
  districtScope?: string;
}): Promise<AuthSession> {
  return requestJson<AuthSession>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchDashboard(params: {
  timeframeDays?: number;
  department?: string;
  district?: string;
  category?: string;
}): Promise<DashboardResponse> {
  const qs = new URLSearchParams();
  if (params.timeframeDays) qs.set('timeframeDays', String(params.timeframeDays));
  if (params.department && params.department !== 'All') qs.set('department', params.department);
  if (params.district && params.district !== 'All') qs.set('district', params.district);
  if (params.category && params.category !== 'All') qs.set('category', params.category);
  const query = qs.toString();
  return requestJson<DashboardResponse>(`/api/dashboard${query ? `?${query}` : ''}`);
}

export function fetchComplaints(
  filters: ComplaintFilterParams,
): Promise<{
  complaints: ComplaintRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const qs = new URLSearchParams();
  if (filters.search) qs.set('search', filters.search);
  if (filters.department && filters.department !== 'All') qs.set('department', filters.department);
  if (filters.district && filters.district !== 'All') qs.set('district', filters.district);
  if (filters.category && filters.category !== 'All') qs.set('category', filters.category);
  if (filters.status && filters.status !== 'All') qs.set('status', filters.status);
  if (filters.repeatOnly) qs.set('repeatOnly', 'true');
  if (filters.timeframeDays) qs.set('timeframeDays', String(filters.timeframeDays));
  if (filters.dateFrom) qs.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) qs.set('dateTo', filters.dateTo);
  if (filters.clusterId) qs.set('clusterId', filters.clusterId);
  if (filters.sortBy) qs.set('sortBy', filters.sortBy);
  if (filters.page) qs.set('page', String(filters.page));
  if (filters.pageSize) qs.set('pageSize', String(filters.pageSize));
  const query = qs.toString();
  return requestJson(`/api/complaints${query ? `?${query}` : ''}`);
}

export function fetchComplaintDetail(id: string): Promise<ComplaintDetailResponse> {
  return requestJson<ComplaintDetailResponse>(`/api/complaints/${encodeURIComponent(id)}`);
}

export function runSemanticSearch(payload: {
  query: string;
  district?: string;
  department?: string;
}): Promise<{ results: SemanticSearchResultItem[]; mode: string }> {
  return requestJson('/api/complaints/semantic-search', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function ingestNewComplaint(payload: {
  text: string;
  district?: string;
  department?: string;
  citizenPhone?: string;
  isRepeat?: boolean;
}): Promise<{
  complaint: ComplaintRecord;
  cluster: GrievanceCluster | null;
  relatedCount: number;
}> {
  return requestJson('/api/complaints', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchClusters(params?: {
  district?: string;
  department?: string;
}): Promise<{ clusters: GrievanceCluster[] }> {
  const qs = new URLSearchParams();
  if (params?.district && params.district !== 'All') qs.set('district', params.district);
  if (params?.department && params.department !== 'All') qs.set('department', params.department);
  const query = qs.toString();
  return requestJson<{ clusters: GrievanceCluster[] }>(
    `/api/clusters${query ? `?${query}` : ''}`,
  );
}

export function fetchClusterDetail(id: string): Promise<{
  cluster: GrievanceCluster;
  complaints: ComplaintRecord[];
  interventions: PreventiveIntervention[];
}> {
  return requestJson(`/api/clusters/${encodeURIComponent(id)}`);
}

export function synthesizeClusterRootCauseApi(
  id: string,
): Promise<{ cluster: GrievanceCluster }> {
  return requestJson(`/api/clusters/${encodeURIComponent(id)}/analyze-root-cause`, {
    method: 'POST',
  });
}

export function verifyClusterHypothesisApi(
  id: string,
  payload: {
    status: VerificationStatus;
    comment: string;
    evidenceNote?: string;
    correctedRootCause?: string;
  },
): Promise<{ cluster: GrievanceCluster }> {
  return requestJson(`/api/clusters/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchResolutionQuality(params?: {
  flag?: string;
  department?: string;
  district?: string;
}): Promise<{
  summary: {
    evaluatedCount: number;
    avgScore: number;
    effectiveCount: number;
    needsReviewCount: number;
    potentiallyIneffectiveCount: number;
    unverifiedClosureCount: number;
  };
  assessments: ResolutionQualityAssessment[];
  totalMatching: number;
}> {
  const qs = new URLSearchParams();
  if (params?.flag && params.flag !== 'All') qs.set('flag', params.flag);
  if (params?.department && params.department !== 'All') qs.set('department', params.department);
  if (params?.district && params.district !== 'All') qs.set('district', params.district);
  const q = qs.toString();
  return requestJson(`/api/resolution-quality${q ? `?${q}` : ''}`);
}

export function submitResolutionReviewApi(
  complaintId: string,
  officerReviewNote: string,
): Promise<{ assessment: ResolutionQualityAssessment }> {
  return requestJson(`/api/resolution-quality/${encodeURIComponent(complaintId)}/review`, {
    method: 'POST',
    body: JSON.stringify({ officerReviewNote }),
  });
}

export function fetchInterventions(
  status?: string,
): Promise<{ interventions: PreventiveIntervention[] }> {
  const qs = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
  return requestJson<{ interventions: PreventiveIntervention[] }>(`/api/interventions${qs}`);
}

export function createInterventionApi(payload: {
  clusterId: string;
  title: string;
  actionPlan: string;
  nodalOfficer: string;
  estimatedCostBand?: string;
  priority?: 'Critical' | 'High' | 'Medium';
  deadline?: string;
  verificationMethod?: string;
}): Promise<{ intervention: PreventiveIntervention }> {
  return requestJson('/api/interventions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateInterventionApi(
  id: string,
  payload: {
    status?: InterventionStatus;
    nodalOfficer?: string;
    fieldNote?: string;
    postInterventionWeeklyComplaints?: number;
  },
): Promise<{ intervention: PreventiveIntervention }> {
  return requestJson(`/api/interventions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchDatasetImports(): Promise<{ imports: ImportJobRecord[] }> {
  return requestJson('/api/datasets/imports');
}

export function importDatasetBatchApi(payload: {
  fileName: string;
  format: 'CSV' | 'JSON';
  content: string;
  columnMap?: {
    description: string;
    district: string;
    department: string;
    helplineRef: string;
    phone: string;
    status: string;
  };
}): Promise<{ job: ImportJobRecord }> {
  return requestJson('/api/datasets/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchTaxonomy(): Promise<{ taxonomy: TaxonomyEntry[] }> {
  return requestJson('/api/taxonomy');
}

export function createTaxonomyApi(payload: {
  department: string;
  service: string;
  category: string;
  subcategory: string;
  complaintType: string;
  possibleRootCauses: string[];
  legacyAliases?: string[];
}): Promise<{ entry: TaxonomyEntry }> {
  return requestJson('/api/taxonomy', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAnalyticsEvaluation(): Promise<AnalyticsEvaluationResponse> {
  return requestJson('/api/analytics');
}

export function fetchUsers(): Promise<{ users: Array<Omit<UserAccount, 'passwordHash'>> }> {
  return requestJson('/api/users');
}

export function createUserApi(payload: {
  name: string;
  email: string;
  role: UserRole;
  departmentScope: string;
  districtScope: string;
  password: string;
}): Promise<{ user: Omit<UserAccount, 'passwordHash'> }> {
  return requestJson('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUserApi(
  id: string,
  payload: { active?: boolean; role?: UserRole; districtScope?: string },
): Promise<{ user: Omit<UserAccount, 'passwordHash'> }> {
  return requestJson(`/api/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAuditLogs(): Promise<{ logs: AuditLogEntry[] }> {
  return requestJson('/api/audit-logs');
}
