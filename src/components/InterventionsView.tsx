import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  MessageSquarePlus,
  PlayCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchInterventions, updateInterventionApi } from '../api';
import type { InterventionStatus, PreventiveIntervention } from '../types';

interface InterventionsViewProps {
  initialStatusFilter?: string;
  canManage: boolean;
  onDataMutated: () => void;
}

const STATUS_TABS: Array<'All' | InterventionStatus> = [
  'All',
  'Awaiting Review',
  'Approved',
  'Under Investigation',
  'Action Planned',
  'In Progress',
  'Completed',
  'Monitoring',
  'Verified',
  'Reopened',
  'Rejected',
  'Dismissed',
];

export const InterventionsView: React.FC<InterventionsViewProps> = ({
  initialStatusFilter = 'All',
  canManage,
  onDataMutated,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [interventions, setInterventions] = useState<PreventiveIntervention[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [postCounts, setPostCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchInterventions('All');
      setInterventions(res.interventions);
      const defaults: Record<string, number> = {};
      res.interventions.forEach((iv) => {
        defaults[iv.id] = Math.max(0, Math.round(iv.baselineWeeklyComplaints * 0.15));
      });
      setPostCounts((prev) => ({ ...defaults, ...prev }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load interventions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTransition = async (
    iv: PreventiveIntervention,
    nextStatus?: InterventionStatus,
    note?: string,
  ) => {
    if (!canManage) return;
    setBusyId(iv.id);
    setError(null);
    try {
      const res = await updateInterventionApi(iv.id, {
        status: nextStatus,
        fieldNote: note,
        postInterventionWeeklyComplaints:
          nextStatus === 'Completed' || nextStatus === 'Verified'
            ? postCounts[iv.id] ?? 0
            : undefined,
      });
      setInterventions((prev) =>
        prev.map((item) => (item.id === iv.id ? res.intervention : item)),
      );
      if (note) {
        setNoteInputs((prev) => ({ ...prev, [iv.id]: '' }));
      }
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update intervention.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleItems = interventions.filter((iv) =>
    statusFilter === 'All' ? true : iv.status === statusFilter,
  );

  const completed = interventions.filter((i) =>
    ['Completed', 'Monitoring', 'Verified'].includes(i.status),
  );
  const totalPrevented = interventions.reduce((sum, i) => sum + i.preventedComplaintsEst, 0);
  const avgReduction =
    completed.length > 0
      ? Math.round(
          completed.reduce((sum, i) => sum + i.repeatReductionPct, 0) / completed.length,
        )
      : 0;

  const impactChartData = interventions
    .filter((i) =>
      ['Completed', 'In Progress', 'Monitoring', 'Verified'].includes(i.status),
    )
    .map((i) => ({
      name: `${i.district} (${i.id})`,
      baseline: i.baselineWeeklyComplaints,
      post: i.postInterventionWeeklyComplaints,
    }));

  return (
    <div className="space-y-6">
      {/* Header & Impact Summary Strip */}
      <section className="navy-glass rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Preventive Interventions &amp; 11-Stage Lifecycle Tracking
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Review recommendations, manage departmental execution from approval to monitoring &amp; verification, and measure repeat-complaint reduction
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/80 border border-slate-700/80 rounded-lg">
            {STATUS_TABS.filter(
              (tab) =>
                tab === 'All' ||
                tab === statusFilter ||
                ['Awaiting Review', 'Approved', 'In Progress', 'Completed', 'Monitoring', 'Verified'].includes(tab) ||
                interventions.some((i) => i.status === tab),
            ).map((tab) => {
              const count =
                tab === 'All'
                  ? interventions.length
                  : interventions.filter((i) => i.status === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    statusFilter === tab
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-800">
          <div>
            <div className="text-xs text-slate-400">Awaiting Officer Review</div>
            <div className="text-xl font-semibold text-sky-300 font-mono tabular-nums mt-1">
              {interventions.filter((i) => ['Identified', 'Awaiting Review'].includes(i.status)).length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Active Field Execution</div>
            <div className="text-xl font-semibold text-amber-300 font-mono tabular-nums mt-1">
              {interventions.filter((i) =>
                ['Approved', 'Under Investigation', 'Action Planned', 'In Progress'].includes(i.status),
              ).length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Avg. Repeat Reduction (Completed/Verified)</div>
            <div className="text-xl font-semibold text-emerald-300 font-mono tabular-nums mt-1">
              {avgReduction}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Est. Repeat Filings Prevented</div>
            <div className="text-xl font-semibold text-slate-100 font-mono tabular-nums mt-1">
              {totalPrevented}
            </div>
          </div>
        </div>
      </section>

      {/* Before vs After Impact Measurement Chart */}
      {impactChartData.length > 0 && (
        <section className="navy-glass rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-slate-100">
              Before vs. After Weekly Complaint Volume
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparing baseline weekly complaint inflow prior to intervention against post-intervention weekly volume
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={{ stroke: '#334155' }} />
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
                <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                <Bar dataKey="baseline" name="Baseline Weekly Complaints" fill="#64748b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="post" name="Post-Intervention Weekly" fill="#34d399" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {error && (
        <div className="bg-rose-500/15 border border-rose-400/30 rounded-lg p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Interventions Action Queue */}
      {loading ? (
        <div className="navy-glass rounded-xl p-8 text-center text-sm text-slate-400">
          Loading preventive interventions...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="navy-glass rounded-xl p-8 text-center text-sm text-slate-400">
          No interventions in "{statusFilter}" status.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((iv) => {
            const isBusy = busyId === iv.id;
            return (
              <article
                key={iv.id}
                className="navy-glass rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-sky-300">{iv.id}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{iv.district}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{iv.department}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>Priority: {iv.priority}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-100 mt-1">{iv.title}</h3>
                    <div className="text-xs text-slate-300 mt-0.5">
                      Linked Cluster: {iv.clusterTitle} &middot; Nodal Officer: {iv.nodalOfficer} &middot;{' '}
                      {iv.estimatedCostBand}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        ['Completed', 'Verified'].includes(iv.status)
                          ? 'text-emerald-300'
                          : ['In Progress', 'Monitoring', 'Approved', 'Action Planned', 'Under Investigation'].includes(iv.status)
                            ? 'text-amber-300'
                            : iv.status === 'Awaiting Review'
                              ? 'text-sky-300'
                              : 'text-rose-300'
                      }`}
                    >
                      {['Completed', 'Verified'].includes(iv.status) && <CheckCircle2 className="w-4 h-4" />}
                      {['In Progress', 'Approved', 'Action Planned', 'Under Investigation'].includes(iv.status) && <Clock className="w-4 h-4" />}
                      {iv.status === 'Monitoring' && <Eye className="w-4 h-4" />}
                      {iv.status === 'Awaiting Review' && <ClipboardCheck className="w-4 h-4" />}
                      {iv.status}
                    </span>
                    {['Completed', 'Monitoring', 'Verified'].includes(iv.status) && (
                      <div className="text-xs font-mono text-emerald-300 font-semibold mt-1 tabular-nums">
                        -{iv.repeatReductionPct}% repeat ({iv.preventedComplaintsEst} prevented)
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-200 leading-relaxed bg-slate-900/70 border border-slate-700/80 rounded-lg p-3.5">
                  {iv.actionPlan}
                </p>

                {iv.fieldNotes.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-300">
                      Execution &amp; Verification Log
                    </div>
                    <div className="space-y-1">
                      {iv.fieldNotes.map((fn) => (
                        <div key={fn.id} className="text-xs text-slate-300 flex gap-2">
                          <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                            {new Date(fn.timestamp).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                          <span>
                            <strong className="text-slate-100">{fn.author}:</strong> {fn.note}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {canManage && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                      <input
                        type="text"
                        aria-label={`Field update note for ${iv.id}`}
                        value={noteInputs[iv.id] || ''}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({ ...prev, [iv.id]: e.target.value }))
                        }
                        placeholder="Add field verification note..."
                        className="flex-1 px-3 py-1.5 text-xs navy-input rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !(noteInputs[iv.id] || '').trim()}
                        onClick={() => handleTransition(iv, undefined, noteInputs[iv.id])}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded-lg disabled:opacity-50 whitespace-nowrap"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        Log Note
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {['Identified', 'Awaiting Review', 'Reopened'].includes(iv.status) && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'Approved',
                                'Approved by Administrator for action planning and field mobilization.',
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Approve Plan
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'In Progress',
                                'Fast-tracked directly into district field execution.',
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-500 disabled:opacity-60 whitespace-nowrap"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            Start Action
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(iv, 'Rejected', 'Rejected during administrative review.')
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-600 text-slate-200 rounded-lg hover:bg-slate-800 whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}

                      {['Approved', 'Under Investigation', 'Action Planned'].includes(iv.status) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleTransition(
                              iv,
                              'In Progress',
                              'District engineering / field team mobilized on site.',
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 whitespace-nowrap"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          Begin Field Execution
                        </button>
                      )}

                      {iv.status === 'In Progress' && (
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`post-count-${iv.id}`}
                            className="text-xs text-slate-300 whitespace-nowrap"
                          >
                            Post-Action Weekly:
                          </label>
                          <input
                            id={`post-count-${iv.id}`}
                            type="number"
                            min={0}
                            max={100}
                            value={postCounts[iv.id] ?? 0}
                            onChange={(e) =>
                              setPostCounts((prev) => ({
                                ...prev,
                                [iv.id]: Number(e.target.value),
                              }))
                            }
                            className="w-16 px-2 py-1 text-xs font-mono navy-input rounded"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'Completed',
                                `Intervention completed; post-action weekly complaints measured at ${postCounts[iv.id] ?? 0}.`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Completed
                          </button>
                        </div>
                      )}

                      {iv.status === 'Completed' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'Monitoring',
                                'Placed into 14-day post-action repeat-complaint monitoring window.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Monitor 14 Days
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'Verified',
                                'Verified sustained complaint reduction and zero recurrence.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify Impact
                          </button>
                        </>
                      )}

                      {iv.status === 'Monitoring' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'Verified',
                                'Monitoring period passed with confirmed reduction in repeat filings.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirm Verified
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(
                                iv,
                                'Reopened',
                                'Post-intervention repeat complaints detected; reopened for corrective action.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-rose-400/40 text-rose-200 rounded-lg hover:bg-rose-500/15 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reopen
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
