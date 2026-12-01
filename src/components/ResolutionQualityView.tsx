import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { fetchResolutionQuality, submitResolutionReviewApi } from '../api';
import type { ResolutionQualityAssessment } from '../types';

interface ResolutionQualityViewProps {
  departments: string[];
  districts: string[];
  canReview: boolean;
  onDataMutated: () => void;
}

const FLAG_STYLES: Record<string, string> = {
  Effective: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Needs Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Potentially Ineffective': 'bg-red-50 text-red-800 border-red-200',
  'Unverified Closure': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Not Yet Closed': 'bg-slate-100 text-slate-700 border-slate-200',
};

export const ResolutionQualityView: React.FC<ResolutionQualityViewProps> = ({
  departments,
  districts,
  canReview,
  onDataMutated,
}) => {
  const [flagFilter, setFlagFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [distFilter, setDistFilter] = useState('All');

  const [summary, setSummary] = useState({
    evaluatedCount: 0,
    avgScore: 0,
    effectiveCount: 0,
    needsReviewCount: 0,
    potentiallyIneffectiveCount: 0,
    unverifiedClosureCount: 0,
  });
  const [assessments, setAssessments] = useState<ResolutionQualityAssessment[]>([]);
  const [totalMatching, setTotalMatching] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAssessments = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchResolutionQuality({
        flag: flagFilter,
        department: deptFilter,
        district: distFilter,
      });
      setSummary(res.summary);
      setAssessments(res.assessments);
      setTotalMatching(res.totalMatching);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resolution-quality data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssessments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flagFilter, deptFilter, distFilter]);

  const handleSubmitReview = async (complaintId: string) => {
    const note = (reviewNotes[complaintId] || '').trim();
    if (note.length < 4) {
      setError('Please enter an officer audit note of at least 4 characters.');
      return;
    }
    setSavingId(complaintId);
    setError(null);
    setNotice(null);
    try {
      const res = await submitResolutionReviewApi(complaintId, note);
      setAssessments((prev) =>
        prev.map((a) => (a.complaintId === complaintId ? res.assessment : a)),
      );
      setReviewNotes((prev) => ({ ...prev, [complaintId]: '' }));
      setNotice(`Saved officer quality audit for ${res.assessment.helplineRef}.`);
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save resolution audit.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <section className="glass-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Resolution-Quality Intelligence &amp; Post-Closure Audit
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Detects premature or paper-only closures by correlating reopening history, inspection evidence, and post-closure repeat complaints in the same ward/service
            </p>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
            Explainable Scoring (0–100)
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-200/70">
          <div className="bg-white/60 border border-white rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Closures Evaluated</div>
            <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {summary.evaluatedCount}
            </div>
          </div>
          <div className="bg-white/60 border border-white rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Avg. Quality Score</div>
            <div className="text-xl font-semibold text-indigo-700 font-mono tabular-nums mt-1">
              {summary.avgScore}/100
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFlagFilter('Potentially Ineffective')}
            className="bg-red-50/70 hover:bg-red-50 border border-red-200/80 rounded-lg p-3.5 text-left transition-colors"
          >
            <div className="text-[11px] font-medium text-red-700">Potentially Ineffective</div>
            <div className="text-xl font-semibold text-red-800 font-mono tabular-nums mt-1">
              {summary.potentiallyIneffectiveCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setFlagFilter('Unverified Closure')}
            className="bg-indigo-50/70 hover:bg-indigo-50 border border-indigo-200/80 rounded-lg p-3.5 text-left transition-colors"
          >
            <div className="text-[11px] font-medium text-indigo-700">Unverified Closure</div>
            <div className="text-xl font-semibold text-indigo-800 font-mono tabular-nums mt-1">
              {summary.unverifiedClosureCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setFlagFilter('Effective')}
            className="bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 rounded-lg p-3.5 text-left transition-colors"
          >
            <div className="text-[11px] font-medium text-emerald-700">Effective Closures</div>
            <div className="text-xl font-semibold text-emerald-800 font-mono tabular-nums mt-1">
              {summary.effectiveCount}
            </div>
          </button>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div>
            <label htmlFor="rq-flag" className="block text-[11px] font-medium text-slate-600 mb-1">
              Resolution Quality Flag
            </label>
            <select
              id="rq-flag"
              value={flagFilter}
              onChange={(e) => setFlagFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="All">All Evaluated Closures</option>
              <option value="Potentially Ineffective">Potentially Ineffective</option>
              <option value="Needs Review">Needs Review</option>
              <option value="Unverified Closure">Unverified Closure</option>
              <option value="Effective">Effective</option>
            </select>
          </div>
          <div>
            <label htmlFor="rq-dept" className="block text-[11px] font-medium text-slate-600 mb-1">
              Department
            </label>
            <select
              id="rq-dept"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rq-dist" className="block text-[11px] font-medium text-slate-600 mb-1">
              District
            </label>
            <select
              id="rq-dist"
              value={distFilter}
              onChange={(e) => setDistFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="All">All Districts</option>
              {districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3.5 text-xs text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div role="status" className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{notice}</span>
        </div>
      )}

      {/* Assessments List */}
      <section className="space-y-3">
        <div className="text-xs text-slate-600 px-1">
          Showing <strong className="text-slate-900 tabular-nums">{assessments.length}</strong> of{' '}
          <strong className="text-slate-900 tabular-nums">{totalMatching}</strong> evaluated records
        </div>

        {loading ? (
          <div className="glass-surface rounded-xl p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-700" />
            Evaluating closure durability and repeat patterns...
          </div>
        ) : assessments.length === 0 ? (
          <div className="glass-surface rounded-xl p-10 text-center text-sm text-slate-500">
            No closures match the selected filter criteria.
          </div>
        ) : (
          <div className="space-y-4">
            {assessments.map((a) => (
              <article key={a.complaintId} className="glass-surface rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">{a.helplineRef}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{a.district}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{a.department}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{a.category}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded border ${
                          FLAG_STYLES[a.flag] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {a.flag === 'Potentially Ineffective' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {a.flag === 'Effective' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {a.flag}
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums">
                        Quality Score: {a.score}/100
                      </span>
                      <span className="text-xs text-slate-600 tabular-nums">
                        Reopened: {a.reopenCount}x &middot; Post-closure similar complaints:{' '}
                        {a.subsequentSimilarCount}
                        {typeof a.daysBetweenClosureAndRecurrence === 'number'
                          ? ` (${a.daysBetweenClosureAndRecurrence} days after closure)`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {a.resolutionDescription && (
                  <div className="bg-white/70 border border-slate-200/80 rounded-md p-3 text-xs text-slate-800">
                    <span className="font-semibold text-slate-700">Recorded Departmental Closure Note: </span>
                    {a.resolutionDescription}
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 mb-1">
                    Explainable Assessment Factors ({a.methodologyNote})
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                    {a.factors.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>

                {a.officerReviewNote && (
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-md p-3 text-xs text-emerald-950">
                    <div className="font-semibold flex items-center gap-1.5">
                      <ClipboardCheck className="w-3.5 h-3.5 text-emerald-700" />
                      Officer Audit Note ({a.reviewedBy})
                    </div>
                    <p className="mt-0.5">{a.officerReviewNote}</p>
                  </div>
                )}

                {canReview && (
                  <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Audit review note for ${a.helplineRef}`}
                      value={reviewNotes[a.complaintId] || ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({
                          ...prev,
                          [a.complaintId]: e.target.value,
                        }))
                      }
                      placeholder="Add quality audit determination (e.g., Field re-inspection ordered; temporary patch insufficient)..."
                      className="flex-1 min-w-[240px] px-3 py-1.5 text-xs bg-white/90 border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      disabled={savingId === a.complaintId}
                      onClick={() => handleSubmitReview(a.complaintId)}
                      className="px-3.5 py-1.5 text-xs font-medium bg-indigo-700 text-white rounded-md hover:bg-indigo-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {savingId === a.complaintId ? 'Saving...' : 'Save Audit Review'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
