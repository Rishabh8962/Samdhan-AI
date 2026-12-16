import React, { useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Database,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { queryCopilotApi } from '../api';
import type { CopilotResponse } from '../types';
import { VoiceAssistantControls } from './VoiceAssistantControls';

interface CopilotPanelProps {
  compact?: boolean;
  onNavigateToCluster?: (clusterId: string) => void;
}

const PRESET_QUERIES: Array<{ label: string; query: string; language: 'en' | 'hi' }> = [
  {
    label: 'Water-supply recurrence',
    query: 'Which district has the highest water-supply recurrence?',
    language: 'en',
  },
  {
    label: 'Repeated electricity causes',
    query: 'What are the main causes of repeated electricity complaints?',
    language: 'en',
  },
  {
    label: 'Unresolved recurring issues',
    query: 'Show unresolved recurring issues.',
    language: 'en',
  },
  {
    label: 'Last 30 days summary',
    query: 'Summarize the last 30 days of grievance intelligence.',
    language: 'en',
  },
  {
    label: 'हिन्दी जल संकट सारांश',
    query: 'मध्य प्रदेश के किस जिले में पेयजल की पुनरावृत्ति शिकायतें सबसे अधिक हैं?',
    language: 'hi',
  },
];

const TAG_STYLE: Record<string, string> = {
  'Observed Fact': 'bg-slate-200 text-slate-800 border-slate-300',
  'AI Hypothesis': 'bg-sky-100 text-sky-800 border-sky-300',
  'Officer Verified': 'bg-emerald-100 text-emerald-800 border-emerald-300',
};

export const CopilotPanel: React.FC<CopilotPanelProps> = ({
  compact = false,
  onNavigateToCluster,
}) => {
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<CopilotResponse | null>(null);

  const runQuery = async (textToRun: string, langOverride?: 'en' | 'hi') => {
    const trimmed = textToRun.trim();
    if (trimmed.length < 3) {
      setError('Please enter at least 3 characters.');
      return;
    }
    const activeLang = langOverride || language;
    setLoading(true);
    setError(null);
    try {
      const res = await queryCopilotApi({
        query: trimmed,
        language: activeLang,
      });
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Copilot query failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runQuery(query);
  };

  return (
    <div className="space-y-4">
      <VoiceAssistantControls
        language={language}
        onLanguageChange={setLanguage}
        textToReadAloud={response?.answer}
        onTranscriptReady={(transcript, autoSubmit) => {
          setQuery(transcript);
          if (autoSubmit) {
            runQuery(transcript);
          }
        }}
      />

      {/* Preset Chips */}
      <div className="flex flex-wrap gap-1.5">
        {PRESET_QUERIES.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setLanguage(p.language);
              setQuery(p.query);
              runQuery(p.query, p.language);
            }}
            className="px-2.5 py-1 text-[11px] font-medium neu-btn rounded-lg transition-colors text-left"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Query Input Form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          aria-label="Ask Samadhan AI Governance Copilot"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            language === 'hi'
              ? 'जिले, विभाग या पुनरावृत्ति समस्याओं के बारे में हिन्दी या English में पूछें...'
              : 'Ask about district recurrence, root causes, unresolved clusters, or department trends...'
          }
          className="flex-1 px-3 py-2 text-xs navy-input rounded-xl"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 disabled:opacity-60 shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          {loading ? 'Analyzing...' : 'Ask Copilot'}
        </button>
      </form>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-300 rounded-xl p-3 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!response && !loading && (
        <div className="neu-well rounded-xl p-4 text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
            <Bot className="w-4 h-4 text-sky-600" />
            Grounded Governance Intelligence Assistant
          </div>
          <p className="leading-relaxed">
            Every Copilot answer is strictly grounded in your authorized Samadhan AI workspace records, displaying supporting citations, date ranges, data sources, and uncertainty disclaimers.
          </p>
        </div>
      )}

      {response && (
        <div className="space-y-4">
          {/* Grounded Answer */}
          <div className="neu-well rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-700">
                <Sparkles className="w-3.5 h-3.5" />
                {response.mode === 'gemini-interactions-grounded'
                  ? 'Gemini Grounded Synthesis'
                  : 'Authorized DB Synthesis'}
              </span>
              <span className="font-mono text-slate-500">
                {response.recordCountAnalyzed} records &middot; {response.dateRange}
              </span>
            </div>

            <div className="text-xs sm:text-sm text-slate-900 leading-relaxed whitespace-pre-line">
              {response.answer}
            </div>

            <div className="pt-2 border-t border-slate-300/70 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
              <Database className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>Scope: {response.authorizedScope}</span>
            </div>
          </div>

          {/* Sources */}
          <div className="neu-well rounded-xl p-3.5 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-700">Data Sources Used</div>
            <ul className="list-disc pl-4 text-[11px] text-slate-600 space-y-0.5">
              {response.sources.map((src, i) => (
                <li key={i}>{src}</li>
              ))}
            </ul>
          </div>

          {/* Supporting Citations */}
          {response.citations.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                Supporting Grounded Records ({response.citations.length})
              </div>
              <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-2.5`}>
                {response.citations.map((cit) => (
                  <div
                    key={`${cit.recordType}-${cit.refId}`}
                    className="navy-glass rounded-xl p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-sky-700">
                        {cit.recordType}: {cit.refId}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          TAG_STYLE[cit.verificationTag] || TAG_STYLE['Observed Fact']
                        }`}
                      >
                        {cit.verificationTag}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {cit.district} &middot; {cit.department}
                    </div>
                    <p className="text-slate-700 leading-relaxed line-clamp-2">{cit.snippet}</p>
                    {cit.recordType === 'Cluster' && onNavigateToCluster && (
                      <button
                        type="button"
                        onClick={() => onNavigateToCluster(cit.refId)}
                        className="text-[11px] font-semibold text-sky-700 hover:underline"
                      >
                        Inspect Cluster &rarr;
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommended Preventive Actions */}
          {response.recommendedActions.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Recommended Preventive Actions (Requires Officer Approval)
              </div>
              <ul className="list-disc pl-4 text-xs text-emerald-900 space-y-1">
                {response.recommendedActions.map((act, idx) => (
                  <li key={idx}>{act}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Uncertainty Note */}
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-[11px] text-amber-900 leading-relaxed">
            <strong>Uncertainty &amp; Epistemic Note:</strong> {response.uncertaintyNote}
          </div>
        </div>
      )}
    </div>
  );
};
