import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FlaskConical,
  Loader2,
  Printer,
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
import { fetchAnalyticsEvaluation } from '../api';
import type { AnalyticsEvaluationResponse } from '../types';

export const AnalyticsReportsView: React.FC = () => {
  const [data, setData] = useState<AnalyticsEvaluationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAnalyticsEvaluation()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load analytics.');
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
        Computing AI benchmarks &amp; operational evaluation metrics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-300 rounded-2xl p-6 text-xs text-rose-800">
        {error || 'Unable to load evaluation metrics.'}
      </div>
    );
  }

  const { aiEvaluation, operationalEvaluation, pilotStages } = data;

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <section className="navy-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            AI Evaluation, Operational Metrics &amp; Executive Reports
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">{data.dataDisclaimer}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <a
            href="/api/reports/export.csv"
            download="samadhan-ai-grievance-report.csv"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Export PII-Masked CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium neu-btn text-slate-800 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save Executive PDF
          </button>
        </div>
      </section>

      {/* AI Model Evaluation Metrics */}
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              AI &amp; Multilingual NLP Validation ({aiEvaluation.observationPeriod})
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Measured on {aiEvaluation.sampleSize}-record bilingual benchmark (Hindi, English, Hinglish)
            </p>
          </div>
          <span className="text-[11px] font-mono font-semibold bg-sky-100 border border-sky-300 px-2.5 py-1 rounded-lg text-sky-800">
            DEMO BENCHMARK METRICS
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Classification Precision</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {Math.round(aiEvaluation.classificationPrecision * 100)}%
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Classification Recall</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {Math.round(aiEvaluation.classificationRecall * 100)}%
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Weighted F1 Score</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-sky-700 mt-1">
              {Math.round(aiEvaluation.classificationF1 * 100)}%
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Duplicate Precision</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {Math.round(aiEvaluation.duplicateDetectionPrecision * 100)}%
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Officer Root-Cause Acceptance</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {Math.round(aiEvaluation.rootCauseAcceptanceRate * 100)}%
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">False Positive / Negative</div>
            <div className="text-sm font-semibold font-mono tabular-nums text-slate-800 mt-2">
              {Math.round(aiEvaluation.falsePositiveRate * 100)}% / {Math.round(aiEvaluation.falseNegativeRate * 100)}%
            </div>
          </div>
        </div>

        {/* Language Breakdown Chart */}
        <div className="h-56 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={aiEvaluation.byLanguage.map((b) => ({
                language: b.language,
                Precision: Math.round(b.precision * 100),
                Recall: Math.round(b.recall * 100),
                F1: Math.round(b.f1 * 100),
              }))}
              margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
              <XAxis dataKey="language" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#94a3b8' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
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
              <Bar dataKey="Precision" fill="#0284c7" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="Recall" fill="#4f46e5" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="F1" fill="#059669" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Operational Impact & Governance Metrics */}
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-sky-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Live Workspace Operational Summary
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Complaints Analyzed</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {operationalEvaluation.totalComplaintsAnalyzed}
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Repeat Rate</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-rose-700 mt-1">
              {operationalEvaluation.repeatComplaintRate}%
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Verified Root Causes</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {operationalEvaluation.verifiedRootCauses}/{operationalEvaluation.recurringClustersDetected}
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Avg. Quality Score</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-sky-700 mt-1">
              {operationalEvaluation.resolutionQualityAvgScore}/100
            </div>
          </div>
          <div className="neu-well rounded-xl p-3.5">
            <div className="text-[11px] text-slate-600">Post-Action Repeat Drop</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {operationalEvaluation.postInterventionRepeatReductionPct}%
            </div>
          </div>
        </div>
      </section>

      {/* Pilot & Shadow-Mode Rollout Framework */}
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Staged Pilot &amp; Shadow-Mode Validation Tracker
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Safe departmental deployment methodology before production CM Helpline 181 integration
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {pilotStages.map((s) => (
            <div
              key={s.stage}
              className="neu-well rounded-xl p-3.5 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="font-mono text-sky-700">{s.stage}</span>
                  {s.status === 'Completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : s.status.includes('Active') ? (
                    <FlaskConical className="w-3.5 h-3.5 text-sky-600" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-900 mt-1">{s.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{s.scope}</div>
              </div>
              <div className="text-[11px] text-slate-700 leading-relaxed border-t border-slate-300/70 pt-2">
                {s.summary}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
