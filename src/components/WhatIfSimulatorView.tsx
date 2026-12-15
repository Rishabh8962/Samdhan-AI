import React, { useEffect, useState } from 'react';
import { Loader2, Play, Sliders } from 'lucide-react';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { runWhatIfSimulationApi } from '../api';
import type { WhatIfScenarioType, WhatIfSimulationResponse } from '../types';

interface WhatIfSimulatorViewProps {
  districts: string[];
  departments: string[];
}

const SCENARIOS: Array<{ id: WhatIfScenarioType; label: string }> = [
  { id: 'increase_maintenance', label: 'Increase Preventive Maintenance Crew Capacity' },
  { id: 'schedule_inspection', label: 'Mandate Pre-Closure Field Quality Inspections' },
  { id: 'resolve_top_cluster', label: 'Eliminate Highest-Repeat Root-Cause Cluster' },
  { id: 'delay_intervention', label: 'Delay Active Interventions (Stress Test)' },
];

export const WhatIfSimulatorView: React.FC<WhatIfSimulatorViewProps> = ({
  districts,
  departments,
}) => {
  const [scenario, setScenario] = useState<WhatIfScenarioType>('increase_maintenance');
  const [district, setDistrict] = useState('All');
  const [department, setDepartment] = useState('All');
  const [intensityPct, setIntensityPct] = useState(50);
  const [horizonDays, setHorizonDays] = useState(30);

  const [result, setResult] = useState<WhatIfSimulationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const executeSimulation = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await runWhatIfSimulationApi({
        scenario,
        district,
        department,
        intensityPct,
        horizonDays,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    executeSimulation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 mb-1">
              <Sliders className="w-4 h-4" />
              Policy Counterfactual Modeling
            </div>
            <h2 className="text-lg font-semibold text-slate-100">
              What-If Governance Decision Simulator
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Model expected grievance volume, repeat-complaint reduction, and uncertainty bounds under alternative intervention policies
            </p>
          </div>
          <span className="px-2.5 py-1 text-[11px] font-mono font-semibold bg-amber-500/15 border border-amber-400/35 text-amber-200 rounded-lg">
            SIMULATED PROJECTION
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-800 items-end">
          <div className="lg:col-span-2">
            <label htmlFor="wi-scenario" className="block text-[11px] font-medium text-slate-300 mb-1">
              Policy Scenario
            </label>
            <select
              id="wi-scenario"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as WhatIfScenarioType)}
              className="w-full px-3 py-2 text-xs navy-input rounded-lg"
            >
              {SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wi-dist" className="block text-[11px] font-medium text-slate-300 mb-1">
              District Scope
            </label>
            <select
              id="wi-dist"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 text-xs navy-input rounded-lg"
            >
              <option value="All">Statewide (All Districts)</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wi-dept" className="block text-[11px] font-medium text-slate-300 mb-1">
              Department Scope
            </label>
            <select
              id="wi-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-xs navy-input rounded-lg"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={executeSimulation}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run Simulation
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <div className="flex justify-between text-[11px] text-slate-300 mb-1">
              <span>Intervention Intensity</span>
              <span className="font-mono text-sky-300">{intensityPct}%</span>
            </div>
            <input
              type="range"
              aria-label="Intervention Intensity Percentage"
              min={10}
              max={100}
              step={5}
              value={intensityPct}
              onChange={(e) => setIntensityPct(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </div>
          <div>
            <label htmlFor="wi-horizon" className="block text-[11px] text-slate-300 mb-1">
              Simulation Horizon
            </label>
            <select
              id="wi-horizon"
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              className="w-full px-3 py-1.5 text-xs navy-input rounded-lg"
            >
              <option value={14}>14 Days (2 Weeks)</option>
              <option value={30}>30 Days (4 Weeks)</option>
              <option value={60}>60 Days (8 Weeks)</option>
              <option value={90}>90 Days (12 Weeks)</option>
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div className="bg-rose-500/15 border border-rose-400/30 rounded-xl p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {result && (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="navy-glass rounded-xl p-4">
              <div className="text-xs text-slate-400">Baseline Weekly Volume</div>
              <div className="text-2xl font-mono font-semibold text-slate-100 mt-1 tabular-nums">
                {result.baselineWeeklyComplaints}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {result.baselineRepeatRatePct}% repeat rate
              </div>
            </div>
            <div className="navy-glass rounded-xl p-4">
              <div className="text-xs text-slate-400">Simulated Weekly Volume</div>
              <div className="text-2xl font-mono font-semibold text-sky-300 mt-1 tabular-nums">
                {result.simulatedWeeklyComplaints}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {result.simulatedRepeatRatePct}% projected repeat rate
              </div>
            </div>
            <div className="navy-glass rounded-xl p-4">
              <div className="text-xs text-slate-400">Net Prevented Grievances</div>
              <div
                className={`text-2xl font-mono font-semibold mt-1 tabular-nums ${
                  result.estimatedPreventedComplaints >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {result.estimatedPreventedComplaints >= 0
                  ? `+${result.estimatedPreventedComplaints}`
                  : result.estimatedPreventedComplaints}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Over {horizonDays}-day horizon</div>
            </div>
            <div className="navy-glass rounded-xl p-4">
              <div className="text-xs text-slate-400">Uncertainty Bounds (%)</div>
              <div className="text-sm font-mono font-semibold text-slate-100 mt-2 tabular-nums">
                {result.uncertaintyBounds.optimisticPct}% / {result.uncertaintyBounds.expectedPct}% /{' '}
                {result.uncertaintyBounds.conservativePct}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Optimistic / Expected / Conservative</div>
            </div>
          </section>

          <section className="navy-glass rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-100">{result.scenarioTitle}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{result.scopeLabel}</p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={result.comparisonSeries} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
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
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                  <Line type="monotone" dataKey="baseline" name="Baseline Projection" stroke="#94a3b8" strokeWidth={2} />
                  <Line type="monotone" dataKey="simulated" name="Simulated Outcome" stroke="#38bdf8" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="lowerBound" name="Lower Bound" stroke="#34d399" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
                  <Line type="monotone" dataKey="upperBound" name="Upper Bound" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800 text-xs">
              <div>
                <div className="font-semibold text-slate-200 mb-1">Explicit Modeling Assumptions</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-300">
                  {result.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-amber-500/10 border border-amber-400/25 rounded-lg p-3 text-amber-200">
                <strong>Simulation Disclaimer:</strong> {result.simulationDisclaimer}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
