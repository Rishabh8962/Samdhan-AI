import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Languages,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchComplaintDetail,
  fetchComplaints,
  ingestNewComplaint,
  runSemanticSearch,
} from '../api';
import type {
  ComplaintDetailResponse,
  ComplaintRecord,
  SemanticSearchResultItem,
} from '../types';

interface ComplaintExplorerViewProps {
  initialDistrict?: string;
  departments: string[];
  districts: string[];
  categories: string[];
  canIngest: boolean;
  onDataMutated: () => void;
  onNavigateToCluster: (clusterId: string) => void;
  openIngestModalSignal: number;
}

const SAMPLE_COMPLAINTS = [
  {
    label: 'Hindi Water Outage',
    text: 'गांव में पिछले पांच दिनों से पानी नहीं आ रहा है। हैंडपंप भी खराब है और बोरवेल की मोटर बार-बार जल रही है।',
    district: 'Sehore',
    isRepeat: true,
  },
  {
    label: 'Hinglish Urban Drain',
    text: 'Indore Ward 14 mein storm drain choke hone se road par waterlogging ho rahi hai aur naya patch work fir toot gaya.',
    district: 'Indore',
    isRepeat: true,
  },
  {
    label: 'English Transformer',
    text: 'Our village 100 KVA transformer in Khurai tripped and burned again during evening irrigation hours due to overload.',
    district: 'Sagar',
    isRepeat: true,
  },
];

export const ComplaintExplorerView: React.FC<ComplaintExplorerViewProps> = ({
  initialDistrict = 'All',
  departments,
  districts,
  categories,
  canIngest,
  onDataMutated,
  onNavigateToCluster,
  openIngestModalSignal,
}) => {
  const [search, setSearch] = useState('');
  const [searchMode, setSearchMode] = useState<'keyword' | 'semantic'>('keyword');
  const [department, setDepartment] = useState('All');
  const [district, setDistrict] = useState(initialDistrict);
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'repeat_desc' | 'severity_desc'>('date_desc');
  const [repeatOnly, setRepeatOnly] = useState(false);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 20;

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [semanticMatches, setSemanticMatches] = useState<
    Record<string, SemanticSearchResultItem>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected complaint detail drawer
  const [selectedDetail, setSelectedDetail] = useState<ComplaintDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Analyze & Ingest New Complaint Modal
  const [ingestOpen, setIngestOpen] = useState(false);
  const [newText, setNewText] = useState('');
  const [newDistrict, setNewDistrict] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newIsRepeat, setNewIsRepeat] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [ingestResult, setIngestResult] = useState<{
    complaint: ComplaintRecord;
    clusterTitle?: string;
    relatedCount: number;
  } | null>(null);

  useEffect(() => {
    setDistrict(initialDistrict);
    setPage(1);
  }, [initialDistrict]);

  useEffect(() => {
    if (openIngestModalSignal > 0 && canIngest) {
      setIngestOpen(true);
    }
  }, [openIngestModalSignal, canIngest]);

  const loadStandardList = async (targetPage = page) => {
    setLoading(true);
    setError(null);
    setSemanticMatches({});
    try {
      const res = await fetchComplaints({
        search: searchMode === 'keyword' ? search : '',
        department,
        district,
        category,
        status,
        repeatOnly,
        sortBy,
        page: targetPage,
        pageSize,
      });
      setComplaints(res.complaints);
      setTotal(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchMode === 'keyword') {
      loadStandardList(page);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, searchMode, department, district, category, status, sortBy, repeatOnly, page]);

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) {
      setSearchMode('keyword');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await runSemanticSearch({
        query: search.trim(),
        district: district !== 'All' ? district : undefined,
        department: department !== 'All' ? department : undefined,
      });
      const map: Record<string, SemanticSearchResultItem> = {};
      res.results.forEach((item) => {
        map[item.complaint.id] = item;
      });
      setSemanticMatches(map);
      setComplaints(res.results.map((r) => r.complaint));
      setTotal(res.results.length);
      setPage(1);
      setTotalPages(1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Semantic search encountered an error.',
      );
    } finally {
      setLoading(false);
    }
  };

  const openComplaintDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const detail = await fetchComplaintDetail(id);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch complaint details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleIngestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newText.trim().length < 8) {
      setIngestError('Please enter at least 8 characters describing the citizen grievance.');
      return;
    }
    setIngesting(true);
    setIngestError(null);
    setIngestResult(null);
    try {
      const res = await ingestNewComplaint({
        text: newText.trim(),
        district: newDistrict || undefined,
        citizenPhone: newPhone || undefined,
        isRepeat: newIsRepeat,
      });
      setIngestResult({
        complaint: res.complaint,
        clusterTitle: res.cluster?.title,
        relatedCount: res.relatedCount,
      });
      setNewText('');
      onDataMutated();
      await loadStandardList(1);
    } catch (err) {
      setIngestError(
        err instanceof Error ? err.message : 'Failed to analyze complaint via Multilingual NLP.',
      );
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Search Bar */}
      <section className="glass-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Bilingual Complaint Intelligence Explorer
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Search Hindi, English &amp; Hinglish grievances, inspect resolution quality, PII redaction, and explainable duplicate links
            </p>
          </div>

          {canIngest ? (
            <button
              type="button"
              onClick={() => {
                setIngestError(null);
                setIngestResult(null);
                setIngestOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-indigo-700 text-white rounded-md hover:bg-indigo-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Analyze &amp; Ingest Complaint
            </button>
          ) : (
            <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-md">
              Read-only role active (Ingestion disabled)
            </span>
          )}
        </div>

        {/* Search + Semantic Toggle */}
        <form onSubmit={handleSemanticSearch} className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search Hindi, English, or Hinglish complaints"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                searchMode === 'semantic'
                  ? 'Semantic query (e.g., "no drinking water in village" matches Hindi complaints)...'
                  : 'Search Hindi / English / Hinglish text, CM181 ID, village, or infrastructure asset...'
              }
              className="w-full pl-9 pr-4 py-2 text-sm bg-white/80 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setSearchMode('keyword')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                searchMode === 'keyword'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Keyword &amp; Concept
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('semantic')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                searchMode === 'semantic'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Vector Semantic Search
            </button>
          </div>

          {searchMode === 'semantic' && (
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-indigo-900 text-white rounded-md hover:bg-indigo-800 transition-colors whitespace-nowrap"
            >
              Run Vector Search
            </button>
          )}
        </form>

        {/* Multi-Facet Filters + Sorting */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-slate-200/70">
          <div>
            <label htmlFor="exp-dept" className="block text-[11px] font-medium text-slate-600 mb-1">
              Department
            </label>
            <select
              id="exp-dept"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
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
            <label htmlFor="exp-dist" className="block text-[11px] font-medium text-slate-600 mb-1">
              District
            </label>
            <select
              id="exp-dist"
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="All">All Districts</option>
              {districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-cat" className="block text-[11px] font-medium text-slate-600 mb-1">
              Category
            </label>
            <select
              id="exp-cat"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-status" className="block text-[11px] font-medium text-slate-600 mb-1">
              Status
            </label>
            <select
              id="exp-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Reopened">Reopened</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div>
            <label htmlFor="exp-sort" className="block text-[11px] font-medium text-slate-600 mb-1">
              Sort Order
            </label>
            <select
              id="exp-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'date_desc' | 'date_asc' | 'repeat_desc' | 'severity_desc');
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white/80 border border-slate-300 rounded-md"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="repeat_desc">Highest Repeat Count</option>
              <option value="severity_desc">Highest Severity</option>
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={() => {
                setRepeatOnly((prev) => !prev);
                setPage(1);
              }}
              aria-pressed={repeatOnly}
              className={`w-full px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                repeatOnly
                  ? 'bg-red-50 border-red-300 text-red-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {repeatOnly ? 'Repeat / Reopened: ON' : 'Repeat / Reopened Only'}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-xs text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Search / Data Error</div>
            <div className="mt-0.5">{error}</div>
          </div>
        </div>
      )}

      {/* Complaints Data Table */}
      <section className="glass-surface rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Showing <strong className="text-slate-900 tabular-nums">{complaints.length}</strong> of{' '}
            <strong className="text-slate-900 tabular-nums">{total}</strong> grievance records &middot; Citizen PII masked
          </span>
          {Object.keys(semanticMatches).length > 0 && (
            <span className="text-indigo-700 font-medium">
              Ranked by cross-lingual semantic cosine similarity
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-700" />
            Loading grievance intelligence records...
          </div>
        ) : complaints.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">No complaints match your filters</p>
            <p className="text-xs text-slate-500 mt-1">
              Try clearing district/status filters or ingesting a new Hindi or English complaint.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">CM181 Ref &amp; Date</th>
                  <th className="py-3 px-4">Location &amp; Department</th>
                  <th className="py-3 px-4">Original &amp; Normalized Intelligence</th>
                  <th className="py-3 px-4">Status &amp; Repeat</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => {
                  const sem = semanticMatches[c.id];
                  return (
                    <tr key={c.id} className="hover:bg-white/60 transition-colors align-top">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {c.helplineRef}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {new Date(c.registeredAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                          Citizen {c.maskedCitizenPhone}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-slate-900">
                          {c.district} &middot; {c.blockOrWard}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">{c.department}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {c.category} &middot;{' '}
                          {c.language === 'hi'
                            ? 'Hindi'
                            : c.language === 'hi-en'
                              ? 'Hinglish'
                              : 'English'}
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-md">
                        <p className="text-xs text-slate-900 font-medium line-clamp-2">
                          {c.originalText}
                        </p>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                          {c.aiSummary}
                        </p>
                        {sem && (
                          <div className="mt-1 text-[11px] font-mono font-semibold text-indigo-700 tabular-nums">
                            Semantic Match: {sem.similarityPct}%
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold ${
                            c.status === 'Reopened'
                              ? 'text-red-700'
                              : c.status === 'Resolved'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {c.status}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {c.isRepeat ? `Repeat (${c.repeatCount}x)` : 'First Filing'}
                          {' · '}
                          {c.severity}
                        </div>
                        {c.reopeningHistory && c.reopeningHistory.length > 0 && (
                          <div className="text-[10px] font-semibold text-red-700 mt-0.5">
                            Reopened {c.reopeningHistory.length}x
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openComplaintDetail(c.id)}
                          className="px-3 py-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50 rounded-md transition-colors"
                        >
                          Inspect Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {searchMode === 'keyword' && totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200/80 flex items-center justify-between text-xs">
            <span className="text-slate-600 tabular-nums">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-45"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-45"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Complaint Detail Slide-Over Drawer */}
      {(selectedDetail || detailLoading) && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Complaint Intelligence Details"
        >
          <div className="bg-white/95 backdrop-blur-md w-full max-w-2xl h-full overflow-y-auto shadow-2xl border-l border-slate-200 p-6 space-y-6">
            {detailLoading || !selectedDetail ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Loading bilingual analysis &amp; resolution audit...
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {selectedDetail.complaint.helplineRef} &middot; Citizen{' '}
                      {selectedDetail.complaint.maskedCitizenPhone} (PII Masked)
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mt-1">
                      {selectedDetail.complaint.district} &middot;{' '}
                      {selectedDetail.complaint.department}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close detail drawer"
                    onClick={() => setSelectedDetail(null)}
                    className="p-2 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* AI Executive Summary */}
                <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                  <div className="text-xs font-semibold text-indigo-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI-Generated Administrative Summary
                  </div>
                  <p className="text-sm text-slate-900 mt-1.5 leading-relaxed">
                    {selectedDetail.complaint.aiSummary}
                  </p>
                </div>

                {/* Bilingual Side-by-Side Original vs Translated/Normalized */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-md p-4">
                    <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mb-2">
                      <Languages className="w-3.5 h-3.5 text-slate-500" />
                      Original Citizen Text ({selectedDetail.complaint.language.toUpperCase()})
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed">
                      {selectedDetail.complaint.originalText}
                    </p>
                  </div>

                  <div className="border border-slate-200 rounded-md p-4 bg-indigo-50/40">
                    <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mb-2">
                      <Languages className="w-3.5 h-3.5 text-indigo-700" />
                      Translated &amp; Normalized Representation
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed">
                      {selectedDetail.complaint.translatedText}
                    </p>
                  </div>
                </div>

                {/* Resolution Quality & Reopening History */}
                <div className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-indigo-700" />
                      Resolution Quality &amp; Closure Durability
                    </div>
                    <span className="text-xs font-mono font-semibold text-indigo-800 tabular-nums">
                      Score: {selectedDetail.resolutionAssessment.score}/100 &middot;{' '}
                      {selectedDetail.resolutionAssessment.flag}
                    </span>
                  </div>
                  {selectedDetail.complaint.resolutionDescription && (
                    <div className="text-xs text-slate-700">
                      <strong>Closure Note:</strong> {selectedDetail.complaint.resolutionDescription}
                    </div>
                  )}
                  <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                    {selectedDetail.resolutionAssessment.factors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                  {selectedDetail.complaint.reopeningHistory &&
                    selectedDetail.complaint.reopeningHistory.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 space-y-1.5">
                        <div className="text-[11px] font-semibold text-red-700">
                          Reopening History ({selectedDetail.complaint.reopeningHistory.length})
                        </div>
                        {selectedDetail.complaint.reopeningHistory.map((r, idx) => (
                          <div key={idx} className="text-xs bg-red-50/70 border border-red-200 rounded p-2">
                            <span className="font-mono text-[11px] text-red-800">
                              {new Date(r.date).toLocaleDateString('en-IN')}:
                            </span>{' '}
                            {r.reason}
                          </div>
                        ))}
                      </div>
                    )}
                </div>

                {/* Extracted Entities */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">
                    NLP Extracted Service &amp; Infrastructure Entities
                  </h4>
                  <dl className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-md p-4">
                    <div>
                      <dt className="text-slate-500">Infrastructure / Service</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {selectedDetail.complaint.entities.infrastructureAsset}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Problem Classification</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {selectedDetail.complaint.entities.problemType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Extracted Location</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {selectedDetail.complaint.entities.locationDetail}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Recurring Issue Signal</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {selectedDetail.complaint.entities.recurringSignal
                          ? 'Yes — Systemic / Repeat Indicator'
                          : 'Single Incident Signal'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Linked Cluster */}
                {selectedDetail.cluster && (
                  <div className="border border-slate-200 rounded-md p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500">Assigned Root-Cause Cluster</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">
                        {selectedDetail.cluster.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                        {selectedDetail.cluster.complaintCount} complaints &middot;{' '}
                        {selectedDetail.cluster.repeatRate}% repeat rate
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const clId = selectedDetail.cluster!.id;
                        setSelectedDetail(null);
                        onNavigateToCluster(clId);
                      }}
                      className="px-3 py-2 text-xs font-medium bg-indigo-900 text-white rounded-md hover:bg-indigo-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      Open Cluster
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Related Complaints with Explainable Similarity Metadata */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">
                    Semantically Related Grievances &amp; Match Explanation ({selectedDetail.relatedComplaints.length})
                  </h4>
                  {selectedDetail.relatedComplaints.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No closely related complaints found above similarity threshold.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                      {selectedDetail.relatedComplaints.map((rel) => (
                        <button
                          key={rel.complaint.id}
                          type="button"
                          onClick={() => openComplaintDetail(rel.complaint.id)}
                          className="w-full p-3 text-left hover:bg-slate-50 transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-slate-900">
                              {rel.complaint.helplineRef} &middot; {rel.complaint.district} (
                              {rel.complaint.language.toUpperCase()})
                            </span>
                            <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                              {rel.similarityPct}% similarity
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 line-clamp-2">
                            {rel.complaint.originalText}
                          </p>
                          <div className="text-[11px] text-slate-600">{rel.matchReason}</div>
                          <div className="flex flex-wrap gap-2 text-[10px] text-slate-500">
                            {rel.locationRelationship && (
                              <span className="bg-slate-100 px-1.5 py-0.5 rounded">
                                {rel.locationRelationship}
                              </span>
                            )}
                            {rel.timeRelationship && (
                              <span className="bg-slate-100 px-1.5 py-0.5 rounded">
                                {rel.timeRelationship}
                              </span>
                            )}
                            {rel.serviceRelationship && (
                              <span className="bg-slate-100 px-1.5 py-0.5 rounded">
                                {rel.serviceRelationship}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Live Multilingual NLP Ingestion Modal */}
      {ingestOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Analyze and Ingest Multilingual Complaint"
        >
          <div className="bg-white/95 backdrop-blur-md rounded-xl border border-slate-200 w-full max-w-xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Multilingual NLP Complaint Ingestion
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Detects Hindi/English/Hinglish, masks PII, translates, extracts entities, embeds, and auto-clusters
                </p>
              </div>
              <button
                type="button"
                aria-label="Close ingest modal"
                onClick={() => setIngestOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="text-[11px] text-slate-500 self-center">Load sample:</span>
              {SAMPLE_COMPLAINTS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setNewText(s.text);
                    setNewDistrict(s.district);
                    setNewIsRepeat(s.isRepeat);
                  }}
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition-colors"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleIngestSubmit} className="space-y-4">
              <div>
                <label htmlFor="ingest-text" className="block text-xs font-medium text-slate-700 mb-1">
                  Citizen Grievance Text (Hindi, English, or Hinglish)
                </label>
                <textarea
                  id="ingest-text"
                  rows={4}
                  required
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Enter citizen complaint text in Hindi (Devanagari), Hinglish, or English..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ingest-district" className="block text-xs font-medium text-slate-700 mb-1">
                    District Hint (Optional)
                  </label>
                  <select
                    id="ingest-district"
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">Auto-detect from complaint text</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ingest-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Citizen Phone (Masked on Save)
                  </label>
                  <input
                    id="ingest-phone"
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="e.g. 9826012345"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsRepeat}
                  onChange={(e) => setNewIsRepeat(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Mark as repeat / previously closed without resolution
              </label>

              {ingestError && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3 text-xs text-red-800 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{ingestError}</span>
                </div>
              )}

              {ingestResult && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 text-xs text-emerald-900 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    Analyzed &amp; Stored as {ingestResult.complaint.helplineRef}
                  </div>
                  <div>
                    Department: <strong>{ingestResult.complaint.department}</strong> &middot;
                    District: <strong>{ingestResult.complaint.district}</strong> &middot;
                    Mode: <strong>{ingestResult.complaint.analysisMode}</strong>
                  </div>
                  <div>Summary: {ingestResult.complaint.aiSummary}</div>
                  <div>
                    Cluster Link:{' '}
                    <strong>{ingestResult.clusterTitle || 'Tracked as standalone pattern'}</strong>{' '}
                    ({ingestResult.relatedCount} related complaints matched)
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIngestOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={ingesting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-indigo-700 text-white rounded-md hover:bg-indigo-800 disabled:opacity-60"
                >
                  {ingesting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {ingesting ? 'Running NLP & Clustering...' : 'Run NLP Analysis & Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
