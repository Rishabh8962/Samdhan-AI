import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MessageSquarePlus,
  PlayCircle,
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
  onDataMutated: () => void;
}

const STATUS_TABS: Array<'All' | InterventionStatus> = [
  'All',
  'Awaiting Review',
  'In Progress',
  'Completed',
  'Dismissed',
];

export const InterventionsView: React.FC<InterventionsViewProps> = ({
  initialStatusFilter = 'All',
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
    setBusyId(iv.id);
    setError(null);
    try {
      const res = await updateInterventionApi(iv.id, {
        status: nextStatus,
        fieldNote: note,
        postInterventionWeeklyComplaints:
          nextStatus === 'Completed' ? postCounts[iv.id] ?? 0 : undefined,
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

  const completed = interventions.filter((i) => i.status === 'Completed');
  const totalPrevented = interventions.reduce((sum, i) => sum + i.preventedComplaintsEst, 0);
  const avgReduction =
    completed.length > 0
      ? Math.round(
          completed.reduce((sum, i) => sum + i.repeatReductionPct, 0) / completed.length,
        )
      : 0;

  const impactChartData = interventions
    .filter((i) => i.status === 'Completed' || i.status === 'In Progress')
    .map((i) => ({
      name: `${i.district} (${i.id})`,
      baseline: i.baselineWeeklyComplaints,
      post: i.postInterventionWeeklyComplaints,
    }));

  return (
    <div className="space-y-6">
      {/* Header & Impact Summary Strip */}
      <section className="glass-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Preventive Interventions &amp; Impact Measurement
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review AI-generated preventive recommendations, monitor district field execution, and verify repeat-complaint reduction
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {STATUS_TABS.map((tab) => {
              const count =
                tab === 'All'
                  ? interventions.length
                  : interventions.filter((i) => i.status === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap tabular-nums ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
          <div>
            <div className="text-xs text-slate-500">Awaiting Officer Review</div>
            <div className="text-xl font-semibold text-blue-700 font-mono tabular-nums mt-1">
              {interventions.filter((i) => i.status === 'Awaiting Review').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Active Field Execution</div>
            <div className="text-xl font-semibold text-amber-700 font-mono tabular-nums mt-1">
              {interventions.filter((i) => i.status === 'In Progress').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Avg. Repeat Reduction (Completed)</div>
            <div className="text-xl font-semibold text-emerald-700 font-mono tabular-nums mt-1">
              {avgReduction}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Est. Repeat Filings Prevented</div>
            <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {totalPrevented}
            </div>
          </div>
        </div>
      </section>

      {/* Before vs After Impact Measurement Chart */}
      {impactChartData.length > 0 && (
        <section className="glass-surface rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-slate-900">
              Before vs. After Weekly Complaint Volume
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparing baseline weekly complaint inflow prior to intervention against post-intervention weekly volume
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="baseline" name="Baseline Weekly Complaints" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="post" name="Post-Intervention Weekly" fill="#15803d" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Interventions Action Queue */}
      {loading ? (
        <div className="glass-surface rounded-xl p-8 text-center text-sm text-slate-500">
          Loading preventive interventions...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="glass-surface rounded-xl p-8 text-center text-sm text-slate-500">
          No interventions in "{statusFilter}" status.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((iv) => {
            const isBusy = busyId === iv.id;
            return (
              <article
                key={iv.id}
                className="glass-surface rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-700">{iv.id}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{iv.district}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{iv.department}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>Priority: {iv.priority}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-1">{iv.title}</h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Linked Cluster: {iv.clusterTitle} &middot; Nodal Officer: {iv.nodalOfficer} &middot;{' '}
                      {iv.estimatedCostBand}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        iv.status === 'Completed'
                          ? 'text-emerald-700'
                          : iv.status === 'In Progress'
                            ? 'text-amber-700'
                            : iv.status === 'Awaiting Review'
                              ? 'text-blue-700'
                              : 'text-slate-500'
                      }`}
                    >
                      {iv.status === 'Completed' && <CheckCircle2 className="w-4 h-4" />}
                      {iv.status === 'In Progress' && <Clock className="w-4 h-4" />}
                      {iv.status === 'Awaiting Review' && <ClipboardCheck className="w-4 h-4" />}
                      {iv.status}
                    </span>
                    {iv.status === 'Completed' && (
                      <div className="text-xs font-mono text-emerald-700 font-semibold mt-1 tabular-nums">
                        -{iv.repeatReductionPct}% repeat ({iv.preventedComplaintsEst} prevented)
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3.5">
                  {iv.actionPlan}
                </p>

                {/* Field Execution Notes */}
                {iv.fieldNotes.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-600">
                      Execution &amp; Verification Log
                    </div>
                    <div className="space-y-1">
                      {iv.fieldNotes.map((fn) => (
                        <div key={fn.id} className="text-xs text-slate-600 flex gap-2">
                          <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                            {new Date(fn.timestamp).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                          <span>
                            <strong className="text-slate-800">{fn.author}:</strong> {fn.note}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Officer Workflow Actions */}
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                    <input
                      type="text"
                      aria-label={`Field update note for ${iv.id}`}
                      value={noteInputs[iv.id] || ''}
                      onChange={(e) =>
                        setNoteInputs((prev) => ({ ...prev, [iv.id]: e.target.value }))
                      }
                      placeholder="Add field verification note..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      disabled={isBusy || !(noteInputs[iv.id] || '').trim()}
                      onClick={() => handleTransition(iv, undefined, noteInputs[iv.id])}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md disabled:opacity-50 whitespace-nowrap"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      Log Note
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {iv.status === 'Awaiting Review' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleTransition(
                              iv,
                              'In Progress',
                              'Approved by Senior Administrator for district field execution.',
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          Approve &amp; Start Action
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleTransition(iv, 'Dismissed', 'Dismissed during administrative review.')
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-100 whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                      </>
                    )}

                    {iv.status === 'In Progress' && (
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`post-count-${iv.id}`}
                          className="text-xs text-slate-600 whitespace-nowrap"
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
                          className="w-16 px-2 py-1 text-xs font-mono border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleTransition(
                              iv,
                              'Completed',
                              `Intervention verified complete; post-action weekly complaints measured at ${postCounts[iv.id] ?? 0}.`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-md hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Completed &amp; Measure Impact
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
