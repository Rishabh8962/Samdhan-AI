import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  RotateCcw,
  ShieldCheck,
  Target,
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
import { fetchDashboard } from '../api';
import type { DashboardResponse, SeverityLevel } from '../types';
import { MadhyaPradeshMap } from './MadhyaPradeshMap';

interface CommandCenterViewProps {
  onNavigateToCluster: (clusterId: string) => void;
  onNavigateToComplaints: (district?: string) => void;
  onNavigateToInterventions: (statusFilter?: string) => void;
  onNavigateToResolutionQuality: () => void;
  refreshToken: number;
}

const SEVERITY_LABEL_STYLE: Record<SeverityLevel, string> = {
  Critical: 'text-rose-300 font-semibold',
  High: 'text-amber-300 font-semibold',
  Medium: 'text-sky-300 font-medium',
  Low: 'text-slate-300 font-medium',
};

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  onNavigateToCluster,
  onNavigateToComplaints,
  onNavigateToInterventions,
  onNavigateToResolutionQuality,
  refreshToken,
}) => {
  const [timeframeDays, setTimeframeDays] = useState<number>(30);
  const [department, setDepartment] = useState<string>('All');
  const [district, setDistrict] = useState<string>('All');
  const [category, setCategory] = useState<string>('All');

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchDashboard({
      timeframeDays: timeframeDays === 0 ? undefined : timeframeDays,
      department,
      district,
      category,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [timeframeDays, department, district, category, refreshToken]);

  const hasActiveFilters =
    timeframeDays !== 30 ||
    department !== 'All' ||
    district !== 'All' ||
    category !== 'All';

  const resetFilters = () => {
    setTimeframeDays(30);
    setDepartment('All');
    setDistrict('All');
    setCategory('All');
  };

  if (loading && !data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading Command Center">
        <div className="h-14 navy-glass rounded-xl animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="h-24 navy-glass rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 navy-glass rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-500/15 border border-rose-400/30 rounded-xl p-6 text-sm text-rose-200">
        <h2 className="font-semibold text-rose-100">Unable to load Command Center metrics</h2>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  if (!data) return null;

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* Global Filter Bar */}
      <section
        aria-label="Dashboard Filters"
        className="navy-glass rounded-xl p-4 flex flex-wrap items-end justify-between gap-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1 min-w-[260px]">
          <div>
            <label htmlFor="cc-timeframe" className="block text-xs font-medium text-slate-300 mb-1">
              Time Window
            </label>
            <select
              id="cc-timeframe"
              value={timeframeDays}
              onChange={(e) => setTimeframeDays(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm navy-input rounded-lg"
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={0}>All Recorded History</option>
            </select>
          </div>

          <div>
            <label htmlFor="cc-department" className="block text-xs font-medium text-slate-300 mb-1">
              Line Department
            </label>
            <select
              id="cc-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-sm navy-input rounded-lg"
            >
              <option value="All">All Departments</option>
              {data.filterOptions.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cc-district" className="block text-xs font-medium text-slate-300 mb-1">
              Madhya Pradesh District
            </label>
            <select
              id="cc-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 text-sm navy-input rounded-lg"
            >
              <option value="All">All 12 Monitored Districts</option>
              {data.filterOptions.districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cc-category" className="block text-xs font-medium text-slate-300 mb-1">
              Grievance Category
            </label>
            <select
              id="cc-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm navy-input rounded-lg"
            >
              <option value="All">All Categories</option>
              {data.filterOptions.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 border border-slate-600/80 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section aria-label="Key Intelligence Metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">Complaints Analyzed</div>
          <div className="mt-2 text-2xl font-semibold text-slate-100 font-mono tabular-nums">
            {kpis.totalComplaintsAnalyzed}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Hindi, English &amp; Hinglish</div>
        </div>

        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">Recurring Clusters</div>
          <div className="mt-2 text-2xl font-semibold text-slate-100 font-mono tabular-nums">
            {kpis.uniqueComplaintClusters}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {kpis.potentialRootCausesCount} hypotheses active
          </div>
        </div>

        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">Repeat Complaint Rate</div>
          <div className="mt-2 text-2xl font-semibold text-rose-300 font-mono tabular-nums">
            {kpis.repeatComplaintPercentage}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.repeatComplaintsCount} repeat / reopened
          </div>
        </div>

        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">Verified Root Causes</div>
          <div className="mt-2 text-2xl font-semibold text-emerald-300 font-mono tabular-nums">
            {kpis.verifiedRootCausesCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Officer-confirmed diagnoses</div>
        </div>

        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">Emerging Hotspots</div>
          <div className="mt-2 text-2xl font-semibold text-amber-300 font-mono tabular-nums">
            {kpis.emergingHotspotsCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Surge anomalies (Z &ge; 1.8)</div>
        </div>

        <button
          type="button"
          onClick={onNavigateToResolutionQuality}
          className="navy-glass hover:border-rose-400/50 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Resolution-Quality Warnings</div>
          <div className="mt-2 text-2xl font-semibold text-rose-300 font-mono tabular-nums">
            {kpis.resolutionQualityWarningsCount}
          </div>
          <div className="mt-1 text-[11px] text-rose-300 inline-flex items-center gap-1">
            Audit ineffective closures <ArrowRight className="w-3 h-3" />
          </div>
        </button>

        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">High-Priority Unresolved</div>
          <div className="mt-2 text-2xl font-semibold text-slate-100 font-mono tabular-nums">
            {kpis.highPriorityUnresolvedCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Critical/High clusters active</div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateToInterventions('Awaiting Review')}
          className="navy-glass hover:border-sky-400/50 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Awaiting Officer Review</div>
          <div className="mt-2 text-2xl font-semibold text-sky-300 font-mono tabular-nums">
            {kpis.recommendationsAwaitingReview}
          </div>
          <div className="mt-1 text-[11px] text-sky-300 inline-flex items-center gap-1">
            Open queue <ArrowRight className="w-3 h-3" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToInterventions('In Progress')}
          className="navy-glass hover:border-amber-400/50 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Actions In Progress</div>
          <div className="mt-2 text-2xl font-semibold text-amber-300 font-mono tabular-nums">
            {kpis.preventiveActionsInProgress}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">District field execution</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToInterventions('Completed')}
          className="navy-glass hover:border-emerald-400/50 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Completed Interventions</div>
          <div className="mt-2 text-2xl font-semibold text-emerald-300 font-mono tabular-nums">
            {kpis.completedInterventions}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Closed &amp; stabilized</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToInterventions('Monitoring')}
          className="navy-glass hover:border-sky-400/50 rounded-xl p-4 text-left transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Awaiting Verification</div>
          <div className="mt-2 text-2xl font-semibold text-sky-300 font-mono tabular-nums">
            {kpis.interventionsAwaitingVerification}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">14-day monitoring window</div>
        </button>

        <div className="navy-glass rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400">Avg. Repeat Reduction</div>
          <div className="mt-2 text-2xl font-semibold text-emerald-300 font-mono tabular-nums">
            {kpis.avgRepeatReductionPct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Across verified interventions</div>
        </div>
      </section>

      {/* Main Spatial + Intelligence Alerts Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <MadhyaPradeshMap
            districts={data.mpDistricts}
            problemLocations={data.problemLocations}
            selectedDistrict={district}
            onSelectDistrict={setDistrict}
            onInspectDistrictComplaints={(dist) => onNavigateToComplaints(dist)}
            onNavigateToCluster={onNavigateToCluster}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* 3-Step Intelligence Pipeline Architecture Strip */}
          <div className="navy-glass-elevated text-slate-100 rounded-xl p-4">
            <div className="text-xs font-semibold text-sky-300">
              Samadhan AI Decision Pipeline
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-2.5">
                <Target className="w-4 h-4 text-sky-300 mb-1.5" />
                <div className="font-semibold text-slate-100">1. Detect Patterns</div>
                <div className="text-slate-300 mt-0.5 tabular-nums">
                  {kpis.uniqueComplaintClusters} clusters
                </div>
              </div>
              <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-2.5">
                <GitBranch className="w-4 h-4 text-sky-300 mb-1.5" />
                <div className="font-semibold text-slate-100">2. Root Causes</div>
                <div className="text-slate-300 mt-0.5 tabular-nums">
                  {kpis.verifiedRootCausesCount} verified
                </div>
              </div>
              <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1.5" />
                <div className="font-semibold text-slate-100">3. Prevent Repeats</div>
                <div className="text-slate-300 mt-0.5 tabular-nums">
                  {kpis.recommendationsAwaitingReview + kpis.preventiveActionsInProgress} active
                </div>
              </div>
            </div>
          </div>

          {/* Recent Intelligence Alerts */}
          <div className="navy-glass rounded-xl p-5 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-slate-100">
                Recent Intelligence Alerts
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">
                {data.recentAlerts.length} signals
              </span>
            </div>

            {data.recentAlerts.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No intelligence alerts match the current filters.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 flex-1">
                {data.recentAlerts.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => {
                      if (alert.type === 'intervention_impact') {
                        onNavigateToInterventions('Completed');
                      } else if (alert.type === 'resolution_quality') {
                        onNavigateToResolutionQuality();
                      } else if (alert.clusterId) {
                        onNavigateToCluster(alert.clusterId);
                      }
                    }}
                    className="w-full py-3 text-left hover:bg-slate-800/60 transition-colors rounded-lg px-2.5 -mx-2.5 flex items-start gap-3"
                  >
                    <div className="mt-0.5 shrink-0">
                      {alert.type === 'intervention_impact' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertTriangle
                          className={`w-4 h-4 ${
                            alert.severity === 'Critical' ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {alert.title}
                        </span>
                        <span className={`text-[11px] shrink-0 ${SEVERITY_LABEL_STYLE[alert.severity]}`}>
                          {alert.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 line-clamp-2 mt-0.5">
                        {alert.description}
                      </p>
                      <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-1.5">
                        <span>{alert.district}</span>
                        <span aria-hidden="true">&middot;</span>
                        <span>{alert.department}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Trend & Department Performance Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 navy-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Grievance Volume &amp; Repeat Surge Trend
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily filing trajectory against rolling baseline and repeat complaints
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-400" aria-hidden="true" />
                Total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-rose-400" aria-hidden="true" />
                Repeat
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.dailyTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Complaints"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="#0284c7"
                  fillOpacity={0.22}
                />
                <Line
                  type="monotone"
                  dataKey="repeat"
                  name="Repeat Complaints"
                  stroke="#fb7185"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#fb7185' }}
                />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  name="Rolling Baseline"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 navy-glass rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-100">
              Department Repeat-Complaint Exposure
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Total vs. repeat grievances by Madhya Pradesh line department
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.departmentMetrics.map((d) => ({
                  ...d,
                  axisLabel:
                    d.shortName === 'Urban Development & Municipal'
                      ? 'Urban & Municipal'
                      : d.shortName === 'Food & Civil Supplies'
                        ? 'Food & PDS'
                        : d.shortName === 'Revenue & Land Records'
                          ? 'Revenue & Land'
                          : d.shortName === 'Public Health & Family Welfare'
                            ? 'Public Health'
                            : d.shortName,
                }))}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  type="category"
                  dataKey="axisLabel"
                  width={126}
                  tick={{ fontSize: 11, fill: '#cbd5e1' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Bar dataKey="total" name="Total Complaints" fill="#38bdf8" radius={[0, 3, 3, 0]} barSize={10} />
                <Bar dataKey="repeat" name="Repeat Complaints" fill="#fb7185" radius={[0, 3, 3, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Department Performance Table */}
      <section className="navy-glass rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Department Performance &amp; Repeat Indicators
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Calculated directly from analyzed grievance records and active preventive interventions
            </p>
          </div>
          <span className="text-xs text-slate-400">{data.dataLabel}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="navy-table-head border-b border-slate-800 text-xs font-semibold">
                <th className="py-3 px-5">Department</th>
                <th className="py-3 px-4 text-right">Analyzed</th>
                <th className="py-3 px-4 text-right">Repeat Filings</th>
                <th className="py-3 px-4 text-right">Repeat Rate</th>
                <th className="py-3 px-4 text-right">Individual Closure Rate</th>
                <th className="py-3 px-4 text-right">Weak Closures</th>
                <th className="py-3 px-5 text-right">Active Preventive Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {data.departmentMetrics.map((dept) => (
                <tr key={dept.department} className="hover:bg-slate-800/50 transition-colors">
                  <td className="py-3 px-5 font-medium text-slate-100">{dept.department}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {dept.total}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {dept.repeat}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                      dept.repeatRate >= 70
                        ? 'text-rose-300'
                        : dept.repeatRate >= 45
                          ? 'text-amber-300'
                          : 'text-slate-200'
                    }`}
                  >
                    {dept.repeatRate}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {dept.resolvedRate}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-300 font-medium">
                    {dept.ineffectiveClosureCount ?? 0}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-sky-300 font-semibold">
                    {dept.activeInterventions}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
