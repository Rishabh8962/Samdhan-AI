import React, { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Loader2, TrendingUp } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchPredictiveAnalyticsApi } from '../api';
import type { PredictiveAnalyticsResponse } from '../types';

export const PredictiveView: React.FC = () => {
  const [horizonDays, setHorizonDays] = useState<number>(14);
  const [data, setData] = useState<PredictiveAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPredictiveAnalyticsApi(horizonDays)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load predictive analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [horizonDays]);

  if (loading && !data) {
    return (
      <div className="navy-glass rounded-2xl p-10 text-center text-sm text-slate-600 flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
        Computing complaint surge forecasts &amp; uncertainty intervals...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-300 rounded-2xl p-6 text-xs text-rose-800">
        {error || 'Unable to load predictive intelligence.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 mb-1">
              <TrendingUp className="w-4 h-4" />
              Statistical Surge &amp; Risk Forecasting
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Predictive Grievance Intelligence ({data.horizonDays}-Day Horizon)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{data.methodology}</p>
          </div>

          <div className="inline-flex items-center p-1 neu-well rounded-xl text-xs">
            {[7, 14, 30].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonDays(h)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  horizonDays === h ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {h} Days
              </button>
            ))}
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900">
          <strong>Statistical Estimate Disclaimer:</strong> {data.estimationDisclaimer}
        </div>
      </section>

      {/* Forecast Chart with 80% / 95% Uncertainty Bands */}
      <section className="navy-glass rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">
            Observed vs. Projected Complaint Volume (80% &amp; 95% Confidence Bands)
          </h3>
          <div className="flex items-center gap-4 text-[11px] text-slate-600 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-600" /> Actual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-600" /> Projected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 bg-sky-500/30 rounded-xs" /> 80% / 95% CI
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.forecastSeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#94a3b8' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#0f172a',
                }}
              />
              <Area type="monotone" dataKey="upper95" name="Upper 95% Bound" stroke="none" fill="#0284c7" fillOpacity={0.14} />
              <Area type="monotone" dataKey="upper80" name="Upper 80% Bound" stroke="none" fill="#0284c7" fillOpacity={0.22} />
              <Line type="monotone" dataKey="actual" name="Observed Actual" stroke="#059669" strokeWidth={2.5} dot={{ r: 3, fill: '#059669' }} />
              <Line type="monotone" dataKey="projected" name="Statistical Projection" stroke="#0284c7" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: '#0284c7' }} />
              <Line type="monotone" dataKey="lower80" name="Lower 80% Bound" stroke="#64748b" strokeWidth={1} strokeDasharray="2 3" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Emerging Z-Score Velocity Alerts + Seasonal Patterns */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 navy-glass rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Emerging Z-Score Velocity Surges ({data.emergingIssues.length})
          </h3>
          <div className="space-y-2.5">
            {data.emergingIssues.map((em) => (
              <div key={em.id} className="neu-well rounded-xl p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{em.title}</span>
                  <span className="font-mono text-rose-700 font-semibold shrink-0">
                    Z={em.zScore} (+{em.velocityChangePct}%)
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 mt-1">
                  {em.district} &middot; {em.department} &middot; {em.signalType}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 navy-glass rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-600" />
            Madhya Pradesh Seasonal Grievance Cycles
          </h3>
          <div className="space-y-2.5">
            {data.seasonalPatterns.map((sp) => (
              <div key={sp.season} className="neu-well rounded-xl p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {sp.season} ({sp.months})
                  </span>
                  <span className="font-mono font-semibold text-sky-700">Load Index: {sp.relativeLoadIndex}x</span>
                </div>
                <p className="text-slate-700">{sp.explanation}</p>
                <div className="text-[11px] text-slate-500">
                  Dominant: {sp.dominantCategories.join(', ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* District Risk Tiers Table */}
      <section className="navy-glass rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-300/70">
          <h3 className="text-sm font-semibold text-slate-900">
            District Risk Tiers &amp; Projected 14-Day Inflow
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="navy-table-head border-b border-slate-300/70 font-semibold">
                <th className="py-2.5 px-4">District &amp; Region</th>
                <th className="py-2.5 px-3 text-right">30d Count</th>
                <th className="py-2.5 px-3 text-right">Est. Next 14d</th>
                <th className="py-2.5 px-3 text-right">Repeat %</th>
                <th className="py-2.5 px-3">Risk Tier</th>
                <th className="py-2.5 px-4">Primary Driver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/60">
              {data.districtRisks.map((dr) => (
                <tr key={dr.district} className="hover:bg-white/45 transition-colors">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">{dr.district}</div>
                    <div className="text-[11px] text-slate-500">{dr.region}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">{dr.current30dCount}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-sky-700">{dr.projectedNext14dCount}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">{dr.repeatRatePct}%</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        dr.riskTier === 'Critical'
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : dr.riskTier === 'Elevated'
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : 'bg-sky-100 text-sky-800 border-sky-300'
                      }`}
                    >
                      {dr.riskTier}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{dr.primaryDriver}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
