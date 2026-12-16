import React, { useEffect, useState } from 'react';
import { Award, Info, Loader2, TrendingDown, TrendingUp } from 'lucide-react';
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
import { fetchDepartmentScorecardsApi } from '../api';
import type { DepartmentScorecardsResponse } from '../types';

export const DepartmentScorecardsView: React.FC = () => {
  const [data, setData] = useState<DepartmentScorecardsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchDepartmentScorecardsApi()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load scorecards.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="navy-glass rounded-2xl p-10 text-center text-sm text-slate-600 flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
        Computing departmental accountability metrics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-300 rounded-2xl p-6 text-xs text-rose-800">
        {error || 'Unable to load department scorecards.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 mb-1">
              <Award className="w-4 h-4" />
              Constructive Diagnostic Accountability
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Department Accountability Scorecards
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{data.methodologyNote}</p>
          </div>
        </div>

        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs text-sky-900 flex items-start gap-2">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <span>
            <strong>Data Limitations &amp; Non-Punitive Framing:</strong> {data.dataLimitationsNote}
          </span>
        </div>
      </section>

      {/* Comparative Chart */}
      <section className="navy-glass rounded-2xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">
          Resolution Durability Score vs. Repeat Complaint Rate (%)
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.scorecards} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
              <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#94a3b8' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#0f172a',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#334155' }} />
              <Bar dataKey="resolutionQualityAvgScore" name="Quality Score (0-100)" fill="#0284c7" radius={[3, 3, 0, 0]} />
              <Bar dataKey="repeatComplaintPct" name="Repeat Rate (%)" fill="#e11d48" radius={[3, 3, 0, 0]} />
              <Bar dataKey="avgRepeatReductionPct" name="Post-Action Reduction (%)" fill="#059669" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Department Metric Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.scorecards.map((sc) => {
          const improved = sc.historicalComparison.deltaPct <= 0;
          return (
            <article key={sc.department} className="navy-glass rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{sc.department}</h3>
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {sc.totalGrievances} grievances &middot; {sc.recurringClustersCount} clusters ({sc.verifiedClustersCount} verified)
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${
                    improved
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}
                >
                  {improved ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                  {sc.historicalComparison.deltaPct > 0
                    ? `+${sc.historicalComparison.deltaPct}%`
                    : `${sc.historicalComparison.deltaPct}%`}{' '}
                  vs prior
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="neu-well rounded-xl p-2.5">
                  <div className="text-slate-600 text-[11px]">Repeat Rate</div>
                  <div className="text-base font-mono font-semibold text-rose-700 mt-0.5">
                    {sc.repeatComplaintPct}%
                  </div>
                </div>
                <div className="neu-well rounded-xl p-2.5">
                  <div className="text-slate-600 text-[11px]">Closure Quality</div>
                  <div className="text-base font-mono font-semibold text-sky-700 mt-0.5">
                    {sc.resolutionQualityAvgScore}/100
                  </div>
                </div>
                <div className="neu-well rounded-xl p-2.5">
                  <div className="text-slate-600 text-[11px]">Preventive Drop</div>
                  <div className="text-base font-mono font-semibold text-emerald-700 mt-0.5">
                    {sc.avgRepeatReductionPct}%
                  </div>
                </div>
                <div className="neu-well rounded-xl p-2.5">
                  <div className="text-slate-600 text-[11px]">Actions Done</div>
                  <div className="text-base font-mono font-semibold text-slate-900 mt-0.5">
                    {sc.interventionsCompleted}/{sc.interventionsTotal}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
