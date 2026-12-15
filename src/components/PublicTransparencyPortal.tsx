import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Download,
  Globe,
  Loader2,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchPublicTransparencyApi } from '../api';
import type { PublicTransparencyResponse } from '../types';
import { ScrollSlideReveal } from './Motion3DPrimitives';

interface PublicTransparencyPortalProps {
  onBackToLanding: () => void;
  onGoToLogin: () => void;
}

export const PublicTransparencyPortal: React.FC<PublicTransparencyPortalProps> = ({
  onBackToLanding,
  onGoToLogin,
}) => {
  const [data, setData] = useState<PublicTransparencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicTransparencyApi()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load public portal.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen navy-canvas-bg text-slate-100">
      <header className="sticky top-0 z-30 navy-sidebar border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </button>
            <div>
              <div className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-sky-400" />
                Samadhan AI Public Transparency Portal
              </div>
              <div className="text-[11px] text-slate-400">
                Citizen-Facing Aggregated Service Reliability Dashboard (Zero PII)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/api/public/report.csv"
              download="samadhan-public-transparency.csv"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Download Public CSV
            </a>
            <button
              type="button"
              onClick={onGoToLogin}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg"
            >
              <LogIn className="w-3.5 h-3.5" />
              Officer Login
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {loading ? (
          <div className="navy-glass rounded-xl p-12 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
            Loading aggregated public accountability metrics...
          </div>
        ) : error || !data ? (
          <div className="bg-rose-500/15 border border-rose-400/30 rounded-xl p-6 text-xs text-rose-200">
            {error || 'Unable to load public transparency data.'}
          </div>
        ) : (
          <>
            <ScrollSlideReveal direction="up" distance={28}>
              <section className="navy-glass rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    Privacy Guarantee: Zero Citizen PII, Zero Phone Numbers, Zero Internal Audit Logs
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    Updated {new Date(data.generatedAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{data.portalDisclaimer}</p>
                <p className="text-[11px] text-slate-400">{data.privacyGuarantee}</p>
              </section>
            </ScrollSlideReveal>

            {/* Statewide Summary KPIs */}
            <section className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                ['Aggregated Records', data.statewideSummary.totalAggregatedGrievances, 'text-slate-100'],
                ['MP Districts', data.statewideSummary.districtsCovered, 'text-sky-300'],
                ['Monitored Clusters', data.statewideSummary.recurringClustersMonitored, 'text-slate-100'],
                ['Verified Root Causes', data.statewideSummary.verifiedRootCauses, 'text-emerald-300'],
                ['Active Actions', data.statewideSummary.activePreventiveActions, 'text-amber-300'],
                ['Completed Fixes', data.statewideSummary.completedInterventions, 'text-emerald-300'],
                ['Avg. Repeat Drop', `${data.statewideSummary.avgPostInterventionReductionPct}%`, 'text-emerald-300'],
              ].map(([label, value, color], idx) => (
                <motion.div
                  key={String(label)}
                  initial={{ opacity: 0, y: 20, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileHover={{ y: -3, scale: 1.03 }}
                  transition={{ duration: 0.38, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  className="navy-glass rounded-xl p-4"
                >
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className={`text-xl font-mono font-semibold mt-1 tabular-nums ${color}`}>
                    {value}
                  </div>
                </motion.div>
              ))}
            </section>

            {/* Charts */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <ScrollSlideReveal direction="left" distance={36} className="lg:col-span-7">
                <div className="navy-glass rounded-xl p-5 h-full">
                  <h2 className="text-base font-semibold text-slate-100 mb-3">
                    14-Day Statewide Grievance &amp; Repeat Volume Trend
                  </h2>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={data.monthlyTrend} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={{ stroke: '#334155' }} />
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
                        <Area type="monotone" dataKey="total" name="Total Grievances" stroke="#38bdf8" fill="#0284c7" fillOpacity={0.22} />
                        <Line type="monotone" dataKey="repeat" name="Repeat Filings" stroke="#fb7185" strokeWidth={2} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </ScrollSlideReveal>

              <ScrollSlideReveal direction="right" distance={36} className="lg:col-span-5">
                <div className="navy-glass rounded-xl p-5 h-full">
                  <h2 className="text-base font-semibold text-slate-100 mb-3">
                    Top Service Categories
                  </h2>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.categoryBreakdown.slice(0, 6)} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={{ stroke: '#334155' }} />
                        <YAxis type="category" dataKey="category" width={145} tick={{ fontSize: 11, fill: '#cbd5e1' }} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderColor: '#334155',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: '#f1f5f9',
                          }}
                        />
                        <Bar dataKey="count" name="Complaints" fill="#38bdf8" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </ScrollSlideReveal>
            </section>

            {/* District Aggregates Table */}
            <section className="navy-glass rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100">
                  District-Level Public Service Indicators
                </h2>
                <span className="text-xs text-slate-400">{data.methodologyNote}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="navy-table-head border-b border-slate-800 font-semibold">
                      <th className="py-2.5 px-4">District</th>
                      <th className="py-2.5 px-3">Region</th>
                      <th className="py-2.5 px-3 text-right">Total Aggregated</th>
                      <th className="py-2.5 px-3 text-right">Repeat Rate</th>
                      <th className="py-2.5 px-3 text-right">Active Clusters</th>
                      <th className="py-2.5 px-4">Primary Issue Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {data.districtAggregates.map((row) => (
                      <tr key={row.district} className="hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-semibold text-slate-100">{row.district}</td>
                        <td className="py-2.5 px-3 text-slate-300">{row.region}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">{row.totalGrievances}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-300">{row.repeatRatePct}%</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-300">{row.activeClusters}</td>
                        <td className="py-2.5 px-4 text-slate-300">{row.topIssueCategory}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};
