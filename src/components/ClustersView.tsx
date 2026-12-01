import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  GitBranch,
  Loader2,
  ShieldPlus,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  createInterventionApi,
  fetchClusterDetail,
  fetchClusters,
  synthesizeClusterRootCauseApi,
} from '../api';
import type {
  ComplaintRecord,
  GrievanceCluster,
  PreventiveIntervention,
} from '../types';

interface ClustersViewProps {
  selectedClusterId?: string | null;
  departments: string[];
  districts: string[];
  onDataMutated: () => void;
  onNavigateToInterventions: (statusFilter?: string) => void;
}

export const ClustersView: React.FC<ClustersViewProps> = ({
  selectedClusterId,
  departments,
  districts,
  onDataMutated,
  onNavigateToInterventions,
}) => {
  const [districtFilter, setDistrictFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [clusters, setClusters] = useState<GrievanceCluster[]>([]);
  const [activeId, setActiveId] = useState<string | null>(selectedClusterId || null);

  const [detail, setDetail] = useState<{
    cluster: GrievanceCluster;
    complaints: ComplaintRecord[];
    interventions: PreventiveIntervention[];
  } | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [synthesizing, setSynthesizing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Promote to Intervention inline form state
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [ivTitle, setIvTitle] = useState('');
  const [ivOfficer, setIvOfficer] = useState('');
  const [ivPlan, setIvPlan] = useState('');
  const [promoting, setPromoting] = useState(false);

  const loadClusters = async () => {
    setLoadingList(true);
    try {
      const res = await fetchClusters({
        district: districtFilter,
        department: departmentFilter,
      });
      setClusters(res.clusters);
      if (selectedClusterId && res.clusters.some((c) => c.id === selectedClusterId)) {
        setActiveId(selectedClusterId);
      } else if (!activeId || !res.clusters.some((c) => c.id === activeId)) {
        setActiveId(res.clusters[0]?.id ?? null);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load clusters.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadClusters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [districtFilter, departmentFilter, selectedClusterId]);

  useEffect(() => {
    if (!activeId) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoadingDetail(true);
    setActionError(null);
    setPromoteOpen(false);
    fetchClusterDetail(activeId)
      .then((res) => {
        if (active) {
          setDetail(res);
          setIvTitle(`Preventive Fix: ${res.cluster.affectedInfrastructure}`);
          setIvPlan(res.cluster.recommendedAction);
          setIvOfficer(`District Nodal Officer (${res.cluster.district})`);
        }
      })
      .catch((err) => {
        if (active) setActionError(err instanceof Error ? err.message : 'Failed to load cluster details.');
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [activeId]);

  const handleRunRootCause = async () => {
    if (!detail) return;
    setSynthesizing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await synthesizeClusterRootCauseApi(detail.cluster.id);
      setDetail((prev) => (prev ? { ...prev, cluster: res.cluster } : prev));
      setClusters((prev) =>
        prev.map((c) => (c.id === res.cluster.id ? res.cluster : c)),
      );
      setIvPlan(res.cluster.recommendedAction);
      setActionNotice('Root-cause diagnosis refreshed from constituent bilingual grievances.');
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Root-cause synthesis failed.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handlePromoteIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setPromoting(true);
    setActionError(null);
    try {
      const res = await createInterventionApi({
        clusterId: detail.cluster.id,
        title: ivTitle.trim(),
        actionPlan: ivPlan.trim(),
        nodalOfficer: ivOfficer.trim(),
      });
      setDetail((prev) =>
        prev ? { ...prev, interventions: [res.intervention, ...prev.interventions] } : prev,
      );
      setPromoteOpen(false);
      setActionNotice(`Recommendation ${res.intervention.id} added to Awaiting Review queue.`);
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create recommendation.');
    } finally {
      setPromoting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Header */}
      <section className="glass-surface rounded-xl p-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Recurring Problem Clusters &amp; Root-Cause Analysis
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Groups semantically related Hindi &amp; English complaints to expose systemic infrastructure and service-delivery failures
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="cl-dist" className="sr-only">
              Filter by district
            </label>
            <select
              id="cl-dist"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md"
            >
              <option value="All">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cl-dept" className="sr-only">
              Filter by department
            </label>
            <select
              id="cl-dept"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cluster List */}
        <div className="lg:col-span-5 glass-surface rounded-xl divide-y divide-slate-200/80 overflow-hidden">
          <div className="px-4 py-3 bg-white/60 text-xs font-semibold text-slate-600 flex items-center justify-between">
            <span>Detected Grievance Clusters ({clusters.length})</span>
            <span>Repeat Rate &amp; Z-Score</span>
          </div>

          {loadingList ? (
            <div className="p-6 text-center text-xs text-slate-500">Loading clusters...</div>
          ) : clusters.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No recurring clusters match these filters.
            </div>
          ) : (
            clusters.map((cl) => {
              const selected = cl.id === activeId;
              return (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => setActiveId(cl.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-mono text-slate-500">
                      {cl.id} &middot; {cl.district}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        cl.status === 'Stabilized'
                          ? 'text-emerald-700'
                          : cl.severity === 'Critical'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {cl.status}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 mt-1 leading-snug">
                    {cl.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                    <span>
                      <strong>{cl.complaintCount}</strong> complaints
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <span className={cl.repeatRate >= 70 ? 'text-red-700 font-semibold' : ''}>
                      {cl.repeatRate}% repeat
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <span className="inline-flex items-center gap-1">
                      {cl.isAnomaly && <AlertTriangle className="w-3 h-3 text-red-600" />}
                      Z={cl.anomalyZScore}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Cluster Deep Root-Cause Workbench */}
        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-6">
          {loadingDetail || !detail ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Select a cluster to inspect systemic root causes and constituent complaints.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs text-slate-500">
                    {detail.cluster.id} &middot; {detail.cluster.department} &middot;{' '}
                    {detail.cluster.district} ({detail.cluster.blockOrWard})
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">
                    {detail.cluster.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={synthesizing}
                    onClick={handleRunRootCause}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0B192C] text-white rounded-md hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    {synthesizing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {synthesizing ? 'Synthesizing...' : 'Run Gemini Root-Cause Analysis'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPromoteOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 whitespace-nowrap"
                  >
                    <ShieldPlus className="w-3.5 h-3.5" />
                    Recommend Preventive Action
                  </button>
                </div>
              </div>

              {actionError && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3 text-xs text-red-800">
                  {actionError}
                </div>
              )}

              {actionNotice && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 text-xs text-emerald-900 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    {actionNotice}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateToInterventions('Awaiting Review')}
                    className="font-semibold text-emerald-800 underline whitespace-nowrap"
                  >
                    Open Review Queue
                  </button>
                </div>
              )}

              {/* Promote Intervention Form */}
              {promoteOpen && (
                <form
                  onSubmit={handlePromoteIntervention}
                  className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Create Preventive Intervention Proposal
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="iv-title" className="block text-[11px] font-medium text-slate-600 mb-1">
                        Intervention Title
                      </label>
                      <input
                        id="iv-title"
                        type="text"
                        required
                        value={ivTitle}
                        onChange={(e) => setIvTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <div>
                      <label htmlFor="iv-officer" className="block text-[11px] font-medium text-slate-600 mb-1">
                        Nodal Officer Assignment
                      </label>
                      <input
                        id="iv-officer"
                        type="text"
                        required
                        value={ivOfficer}
                        onChange={(e) => setIvOfficer(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="iv-plan" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Preventive Action Plan
                    </label>
                    <textarea
                      id="iv-plan"
                      rows={3}
                      required
                      value={ivPlan}
                      onChange={(e) => setIvPlan(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPromoteOpen(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={promoting}
                      className="px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-60"
                    >
                      {promoting ? 'Submitting...' : 'Submit to Awaiting Review'}
                    </button>
                  </div>
                </form>
              )}

              {/* Root-Cause Summary & Evidence */}
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                  <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-blue-700" />
                    Detected Systemic Root Cause &middot; {detail.cluster.affectedInfrastructure}
                  </div>
                  <p className="text-sm text-slate-900 mt-1.5 leading-relaxed">
                    {detail.cluster.rootCauseSummary}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                    {detail.cluster.rootCauseEvidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>

                <div className="border border-blue-200 bg-blue-50/40 rounded-md p-4">
                  <div className="text-xs font-semibold text-blue-900">
                    Evidence-Backed Preventive Recommendation
                  </div>
                  <p className="text-sm text-slate-900 mt-1 leading-relaxed">
                    {detail.cluster.recommendedAction}
                  </p>
                </div>
              </div>

              {/* Weekly Velocity Chart */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-2">
                  Cluster Weekly Filing &amp; Repeat Trajectory
                </h4>
                <div className="h-44 w-full border border-slate-200 rounded-md p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={detail.cluster.weeklyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Total Complaints" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="repeatCount" name="Repeat Filings" fill="#dc2626" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Linked Interventions */}
              {detail.interventions.length > 0 && (
                <div className="border border-slate-200 rounded-md p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold text-slate-800">
                      Linked Preventive Interventions ({detail.interventions.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => onNavigateToInterventions()}
                      className="text-xs font-medium text-blue-700 inline-flex items-center gap-1 hover:underline"
                    >
                      Track Interventions <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {detail.interventions.map((iv) => (
                      <div
                        key={iv.id}
                        className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded border border-slate-200"
                      >
                        <span className="font-medium text-slate-900">{iv.title}</span>
                        <span className="font-semibold text-blue-700 shrink-0 ml-2">
                          {iv.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Constituent Grievances */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-2">
                  Constituent Hindi &amp; English Complaints ({detail.complaints.length})
                </h4>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {detail.complaints.map((c) => (
                    <div key={c.id} className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">
                          {c.helplineRef} &middot; {c.villageOrLocality}
                        </span>
                        <span className={c.isRepeat ? 'text-red-700 font-semibold' : ''}>
                          {c.status} &middot; {c.language.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-slate-900 font-medium">{c.originalText}</p>
                      <p className="text-slate-600">Summary: {c.aiSummary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
