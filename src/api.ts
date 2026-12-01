import type {
  ComplaintDetailResponse,
  ComplaintFilterParams,
  ComplaintRecord,
  DashboardResponse,
  GrievanceCluster,
  InterventionStatus,
  PreventiveIntervention,
  SemanticSearchResultItem,
} from './types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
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
): Promise<{ complaints: ComplaintRecord[]; total: number }> {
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
  const query = qs.toString();
  return requestJson<{ complaints: ComplaintRecord[]; total: number }>(
    `/api/complaints${query ? `?${query}` : ''}`,
  );
}

export function fetchComplaintDetail(id: string): Promise<ComplaintDetailResponse> {
  return requestJson<ComplaintDetailResponse>(`/api/complaints/${encodeURIComponent(id)}`);
}

export function runSemanticSearch(payload: {
  query: string;
  district?: string;
  department?: string;
}): Promise<{ results: SemanticSearchResultItem[]; mode: string }> {
  return requestJson<{ results: SemanticSearchResultItem[]; mode: string }>(
    '/api/complaints/semantic-search',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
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
