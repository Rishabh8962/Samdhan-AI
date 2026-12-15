import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  HelpCircle,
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
  verifyClusterHypothesisApi,
} from '../api';
import type {
  ComplaintRecord,
  GrievanceCluster,
  PreventiveIntervention,
  VerificationStatus,
} from '../types';

interface ClustersViewProps {
  selectedClusterId?: string | null;
  departments: string[];
  districts: string[];
  canVerify: boolean;
  onDataMutated: () => void;
  onNavigateToInterventions: (statusFilter?: string) => void;
}

const VERIFICATION_STATUS_STYLE: Record<string, string> = {
  Confirmed: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35',
  Verified: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35',
  'Partially Confirmed': 'bg-sky-500/15 text-sky-200 border-sky-400/35',
  'Further Investigation Required': 'bg-amber-500/15 text-amber-200 border-amber-400/35',
  'Under Verification': 'bg-amber-500/15 text-amber-200 border-amber-400/35',
  Rejected: 'bg-rose-500/15 text-rose-200 border-rose-400/35',
  'Awaiting Review': 'bg-slate-800 text-slate-300 border-slate-600',
};

export const ClustersView: React.FC<ClustersViewProps> = ({
  selectedClusterId,
  departments,
  districts,
  canVerify,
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

  const [verifyStatus, setVerifyStatus] = useState<VerificationStatus>('Confirmed');
  const [verifyComment, setVerifyComment] = useState('');
  const [verifyEvidence, setVerifyEvidence] = useState('');
  const [verifying, setVerifying] = useState(false);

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
    if (!detail || !canVerify) return;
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
      setActionNotice('Root-cause hypothesis refreshed with updated confidence and missing-evidence check.');
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Root-cause synthesis failed.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !canVerify) return;
    setVerifying(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await verifyClusterHypothesisApi(detail.cluster.id, {
        status: verifyStatus,
        comment: verifyComment.trim(),
        evidenceNote: verifyEvidence.trim() || undefined,
      });
      setDetail((prev) => (prev ? { ...prev, cluster: res.cluster } : prev));
      setClusters((prev) =>
        prev.map((c) => (c.id === res.cluster.id ? res.cluster : c)),
      );
      setVerifyComment('');
      setVerifyEvidence('');
      setActionNotice(`Officer verification recorded: ${res.cluster.verificationStatus}.`);
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save verification decision.');
    } finally {
      setVerifying(false);
    }
  };

  const handlePromoteIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !canVerify) return;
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
      <section className="navy-glass rounded-xl p-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Recurring Problem Clusters &amp; Root-Cause Intelligence
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Separates observed citizen facts from AI root-cause hypotheses until verified by a designated officer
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
              className="px-3 py-2 text-xs navy-input rounded-lg"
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
              className="px-3 py-2 text-xs navy-input rounded-lg"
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
        <div className="lg:col-span-5 navy-glass rounded-xl divide-y divide-slate-800 overflow-hidden">
          <div className="px-4 py-3 navy-table-head text-xs font-semibold flex items-center justify-between">
            <span>Detected Grievance Clusters ({clusters.length})</span>
            <span>Verification &amp; Repeat Rate</span>
          </div>

          {loadingList ? (
            <div className="p-6 text-center text-xs text-slate-400">Loading clusters...</div>
          ) : clusters.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No recurring clusters match these filters.
            </div>
          ) : (
            clusters.map((cl) => {
              const selected = cl.id === activeId;
              const vStatus = cl.verificationStatus || 'Awaiting Review';
              return (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => setActiveId(cl.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selected ? 'bg-sky-500/15 border-l-2 border-l-sky-400' : 'hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-mono text-sky-300">
                      {cl.id} &middot; {cl.district}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        VERIFICATION_STATUS_STYLE[vStatus] || 'bg-slate-800 text-slate-300 border-slate-600'
                      }`}
                    >
                      {vStatus}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-100 mt-1.5 leading-snug">
                    {cl.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300 tabular-nums">
                    <span>
                      <strong className="text-white">{cl.complaintCount}</strong> complaints
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <span className={cl.repeatRate >= 70 ? 'text-rose-300 font-semibold' : ''}>
                      {cl.repeatRate}% repeat
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <span className="inline-flex items-center gap-1">
                      {cl.isAnomaly && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                      Z={cl.anomalyZScore}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Cluster Deep Root-Cause & Verification Workbench */}
        <div className="lg:col-span-7 navy-glass rounded-xl p-6 space-y-6">
          {loadingDetail || !detail ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Select a cluster to inspect observed facts, AI root-cause hypotheses, and verification steps.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="text-xs text-slate-400">
                    {detail.cluster.id} &middot; {detail.cluster.department} &middot;{' '}
                    {detail.cluster.district} ({detail.cluster.blockOrWard})
                  </div>
                  <h3 className="text-lg font-semibold text-slate-100 mt-1">
                    {detail.cluster.title}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold px-2 py-0.5 rounded border ${
                        VERIFICATION_STATUS_STYLE[detail.cluster.verificationStatus || 'Awaiting Review']
                      }`}
                    >
                      Verification: {detail.cluster.verificationStatus || 'Awaiting Review'}
                    </span>
                    <span className="font-mono text-sky-200 bg-sky-500/15 border border-sky-400/30 px-2 py-0.5 rounded">
                      Confidence: {detail.cluster.confidenceLevel || 'Medium'}
                    </span>
                  </div>
                </div>

                {canVerify && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={synthesizing}
                      onClick={handleRunRootCause}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-800 border border-slate-600 text-slate-100 rounded-lg hover:bg-slate-700 disabled:opacity-60 whitespace-nowrap"
                    >
                      {synthesizing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                      )}
                      {synthesizing ? 'Synthesizing...' : 'Refresh AI Hypothesis'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPromoteOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 whitespace-nowrap"
                    >
                      <ShieldPlus className="w-3.5 h-3.5" />
                      Recommend Preventive Action
                    </button>
                  </div>
                )}
              </div>

              {actionError && (
                <div className="bg-rose-500/15 border border-rose-400/30 rounded-lg p-3 text-xs text-rose-200">
                  {actionError}
                </div>
              )}

              {actionNotice && (
                <div className="bg-emerald-500/15 border border-emerald-400/30 rounded-lg p-3 text-xs text-emerald-100 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    {actionNotice}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateToInterventions('Awaiting Review')}
                    className="font-semibold text-emerald-300 underline whitespace-nowrap"
                  >
                    Open Review Queue
                  </button>
                </div>
              )}

              {/* Promote Intervention Form */}
              {promoteOpen && (
                <form
                  onSubmit={handlePromoteIntervention}
                  className="bg-slate-900/80 border border-slate-700/80 rounded-lg p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-100">
                    Create Preventive Intervention Proposal
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="iv-title" className="block text-[11px] font-medium text-slate-300 mb-1">
                        Intervention Title
                      </label>
                      <input
                        id="iv-title"
                        type="text"
                        required
                        value={ivTitle}
                        onChange={(e) => setIvTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs navy-input rounded"
                      />
                    </div>
                    <div>
                      <label htmlFor="iv-officer" className="block text-[11px] font-medium text-slate-300 mb-1">
                        Nodal Officer Assignment
                      </label>
                      <input
                        id="iv-officer"
                        type="text"
                        required
                        value={ivOfficer}
                        onChange={(e) => setIvOfficer(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs navy-input rounded"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="iv-plan" className="block text-[11px] font-medium text-slate-300 mb-1">
                      Preventive Action Plan
                    </label>
                    <textarea
                      id="iv-plan"
                      rows={3}
                      required
                      value={ivPlan}
                      onChange={(e) => setIvPlan(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs navy-input rounded"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPromoteOpen(false)}
                      className="px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 rounded"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={promoting}
                      className="px-3.5 py-1.5 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-500 disabled:opacity-60"
                    >
                      {promoting ? 'Submitting...' : 'Submit to Awaiting Review'}
                    </button>
                  </div>
                </form>
              )}

              {/* Observed Facts vs AI Patterns */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-900/70 border border-slate-700/80 rounded-lg p-4">
                  <div className="text-xs font-semibold text-slate-100 mb-2">
                    1. Observed Facts (From Records)
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                    {(detail.cluster.observedFacts || detail.cluster.rootCauseEvidence).map((fact, i) => (
                      <li key={i}>{fact}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-sky-500/10 border border-sky-400/25 rounded-lg p-4">
                  <div className="text-xs font-semibold text-sky-200 mb-2">
                    2. AI-Detected Correlation Patterns
                  </div>
                  <ul className="space-y-1 text-xs text-slate-200 list-disc pl-4">
                    {(detail.cluster.aiDetectedPatterns || detail.cluster.rootCauseEvidence).map((pat, i) => (
                      <li key={i}>{pat}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* AI Root-Cause Hypothesis */}
              <div className="bg-slate-900/70 border border-slate-700/80 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-sky-400" />
                    3. AI Root-Cause Hypothesis (Requires Officer Verification) &middot;{' '}
                    {detail.cluster.affectedInfrastructure}
                  </div>
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">
                  {detail.cluster.rootCauseSummary}
                </p>
                {detail.cluster.confidenceExplanation && (
                  <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded p-2.5">
                    <strong className="text-slate-100">Confidence Rationale ({detail.cluster.confidenceLevel}):</strong>{' '}
                    {detail.cluster.confidenceExplanation}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                  {detail.cluster.alternativeExplanations &&
                    detail.cluster.alternativeExplanations.length > 0 && (
                      <div className="bg-amber-500/10 border border-amber-400/30 rounded-lg p-3">
                        <div className="font-semibold text-amber-200 flex items-center gap-1 mb-1">
                          <HelpCircle className="w-3.5 h-3.5" />
                          Alternative Explanations to Rule Out
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-200">
                          {detail.cluster.alternativeExplanations.map((alt, idx) => (
                            <li key={idx}>{alt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {detail.cluster.missingEvidence && detail.cluster.missingEvidence.length > 0 && (
                    <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                      <div className="font-semibold text-slate-100 mb-1">
                        Missing Evidence &amp; Verification Steps
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-300">
                        {detail.cluster.missingEvidence.map((me, idx) => (
                          <li key={idx}>{me}</li>
                        ))}
                        {detail.cluster.verificationSteps?.map((step, idx) => (
                          <li key={`vs-${idx}`} className="text-sky-300">
                            {step}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Officer Verification Workflow Form */}
              <div className="border border-sky-400/30 bg-sky-500/10 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-sky-100 flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-sky-400" />
                    Officer Root-Cause Verification Workflow
                  </div>
                  <span className="text-[11px] text-sky-200 font-medium">
                    Current: {detail.cluster.verificationStatus || 'Awaiting Review'}
                  </span>
                </div>

                {canVerify ? (
                  <form onSubmit={handleVerifySubmit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="ver-status" className="block text-[11px] font-medium text-slate-300 mb-1">
                          Verification Determination
                        </label>
                        <select
                          id="ver-status"
                          value={verifyStatus}
                          onChange={(e) => setVerifyStatus(e.target.value as VerificationStatus)}
                          className="w-full px-2.5 py-1.5 text-xs navy-input rounded"
                        >
                          <option value="Confirmed">Confirmed (Field Verified)</option>
                          <option value="Partially Confirmed">Partially Confirmed</option>
                          <option value="Further Investigation Required">Further Investigation Required</option>
                          <option value="Rejected">Rejected (Incorrect Hypothesis)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="ver-evidence" className="block text-[11px] font-medium text-slate-300 mb-1">
                          Field Evidence / Inspection Ref (Optional)
                        </label>
                        <input
                          id="ver-evidence"
                          type="text"
                          value={verifyEvidence}
                          onChange={(e) => setVerifyEvidence(e.target.value)}
                          placeholder="e.g., Sub-engineer site log #44 / Pressure gauge test"
                          className="w-full px-2.5 py-1.5 text-xs navy-input rounded"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="ver-comment" className="block text-[11px] font-medium text-slate-300 mb-1">
                        Officer Verification Remarks *
                      </label>
                      <input
                        id="ver-comment"
                        type="text"
                        required
                        minLength={4}
                        value={verifyComment}
                        onChange={(e) => setVerifyComment(e.target.value)}
                        placeholder="Record verification findings distinguishing root cause from surface symptoms..."
                        className="w-full px-2.5 py-1.5 text-xs navy-input rounded"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={verifying}
                        className="px-3.5 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 disabled:opacity-60"
                      >
                        {verifying ? 'Saving Verification...' : 'Record Officer Verification'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-slate-300">
                    Read-only role active: verification updates require District Officer or Administrator access.
                  </p>
                )}

                {detail.cluster.verificationHistory && detail.cluster.verificationHistory.length > 0 && (
                  <div className="pt-2 border-t border-sky-400/20 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-200">
                      Verification Audit Trail
                    </div>
                    {detail.cluster.verificationHistory.map((vh) => (
                      <div key={vh.id} className="text-xs bg-slate-900/80 border border-slate-700/80 rounded p-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-100">
                            {vh.officerName} ({vh.officerRole})
                          </span>
                          <span className="font-mono text-sky-300">
                            {vh.previousStatus} &rarr; {vh.newStatus}
                          </span>
                        </div>
                        <div className="text-slate-300 mt-0.5">{vh.comment}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Weekly Velocity Chart */}
              <div>
                <h4 className="text-xs font-semibold text-slate-200 mb-2">
                  Cluster Weekly Filing &amp; Repeat Trajectory
                </h4>
                <div className="h-44 w-full border border-slate-800 bg-slate-900/70 rounded-lg p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={detail.cluster.weeklyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={{ stroke: '#334155' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#f1f5f9',
                        }}
                      />
                      <Bar dataKey="count" name="Total Complaints" fill="#38bdf8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="repeatCount" name="Repeat Filings" fill="#fb7185" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Linked Interventions */}
              {detail.interventions.length > 0 && (
                <div className="bg-slate-900/70 border border-slate-700/80 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold text-slate-100">
                      Linked Preventive Interventions ({detail.interventions.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => onNavigateToInterventions()}
                      className="text-xs font-medium text-sky-300 inline-flex items-center gap-1 hover:underline"
                    >
                      Track Interventions <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {detail.interventions.map((iv) => (
                      <div
                        key={iv.id}
                        className="flex items-center justify-between text-xs bg-slate-950/60 px-3 py-2 rounded border border-slate-800"
                      >
                        <span className="font-medium text-slate-100">{iv.title}</span>
                        <span className="font-semibold text-sky-300 shrink-0 ml-2">
                          {iv.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Constituent Grievances */}
              <div>
                <h4 className="text-xs font-semibold text-slate-200 mb-2">
                  Constituent Hindi &amp; English Complaints ({detail.complaints.length})
                </h4>
                <div className="divide-y divide-slate-800 border border-slate-700/80 rounded-lg bg-slate-900/70">
                  {detail.complaints.slice(0, 12).map((c) => (
                    <div key={c.id} className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-mono font-semibold text-sky-300">
                          {c.helplineRef} &middot; {c.villageOrLocality}
                        </span>
                        <span className={c.isRepeat ? 'text-rose-300 font-semibold' : ''}>
                          {c.status} &middot; {c.language.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-slate-100 font-medium">{c.originalText}</p>
                      <p className="text-slate-400">Summary: {c.aiSummary}</p>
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
