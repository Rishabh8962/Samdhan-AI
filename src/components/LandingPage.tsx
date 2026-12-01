import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  GitBranch,
  Languages,
  MapPin,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';

interface LandingPageProps {
  onGoToLogin: () => void;
  onEnterWorkspace: () => void;
}

const FLOW_STEPS = [
  {
    step: '01. Bilingual Ingestion & PII Shield',
    title: 'Hindi, English & Hinglish Normalization',
    detail:
      'Ingests CM Helpline 181 citizen filings across scripts, fixes colloquial typos, translates Hindi↔English, and redacts mobile/Aadhaar numbers automatically.',
    outcome: 'Privacy-safe normalized text',
  },
  {
    step: '02. Cross-Lingual Semantic Clustering',
    title: 'Connects Duplicate Systemic Complaints',
    detail:
      'Uses multilingual Gemini embeddings so "गांव में पांच दिनों से पानी नहीं आ रहा" and "No drinking water supply in village" converge into the same problem cluster.',
    outcome: 'Eliminates siloed ticket blindness',
  },
  {
    step: '03. Geospatial & Surge Anomaly Detection',
    title: 'Pinpoints Hotspots on Google Maps',
    detail:
      'Computes rolling Z-scores across 12 Madhya Pradesh districts and plots village, block, and municipal ward problem coordinates in real time.',
    outcome: 'Early surge warning (Z >= 1.8)',
  },
  {
    step: '04. Root-Cause Diagnosis Engine',
    title: 'Synthesizes Underlying Asset Failures',
    detail:
      'Examines clustered evidence to uncover why tickets keep reopening—such as low-voltage pump burnouts, 100 KVA transformer overload, or silted storm drains.',
    outcome: 'Evidence-backed diagnosis',
  },
  {
    step: '05. Preventive Action & Impact Loop',
    title: 'Tracks Field Fixes & Repeat Reduction',
    detail:
      'Routes corrective engineering proposals to District Nodal Officers and verifies post-intervention drops in weekly complaint volume.',
    outcome: 'Measurable repeat prevention',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onGoToLogin,
  onEnterWorkspace,
}) => {
  return (
    <div className="min-h-screen ambient-civic-bg text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand wordmark — 4 nav links — 1 primary CTA */}
      <header className="sticky top-0 z-40 glass-surface border-b border-slate-200/70">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Samadhan AI
          </a>

          <nav
            aria-label="Landing Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Intelligence Flow
            </a>
            <a
              href="#modules"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Platform Modules
            </a>
            <a
              href="#impact"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              MP Impact
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGoToLogin}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Officer Login
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section id="overview" className="max-w-[1200px] mx-auto px-6 pt-12 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium text-blue-800">
                Government of Madhya Pradesh &middot; CM Helpline 181 Decision-Support Layer
              </div>

              <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                Stop Closing Repeat Grievances. Resolve the Root Cause.
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                Samadhan AI sits alongside CM Helpline 181 as an operational intelligence layer.
                It reads bilingual Hindi and English citizen complaints, clusters recurring issues
                across villages and wards, pinpoints hotspots on Google Maps, diagnoses systemic
                infrastructure failures, and verifies whether preventive fixes reduce repeat filings.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  Sign In to Officer Portal
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onEnterWorkspace}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium glass-surface text-slate-900 rounded-lg hover:bg-white transition-colors whitespace-nowrap"
                >
                  Open Live Command Center
                </button>
              </div>
            </div>

            {/* Frosted Dark Navy Glass Architecture Summary Panel */}
            <div className="lg:col-span-5 glass-dark text-slate-100 rounded-2xl p-6 flex flex-col justify-between space-y-6">
              <div>
                <div className="text-xs font-medium text-blue-300">
                  Core Operational Shift
                </div>
                <h2 className="text-lg font-semibold text-white mt-1">
                  From Ticket Routing to Systemic Prevention
                </h2>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  Closing 150 individual water complaints without repairing the burned submersible
                  pump guarantees 150 more filings next month. Samadhan AI connects every signal.
                </p>
              </div>

              <div className="space-y-3">
                <div className="bg-white/5 border border-white/10 rounded-lg p-3.5">
                  <div className="text-xs font-semibold text-white">
                    Traditional Workflow
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Register &rarr; Classify Department &rarr; Close Individual Ticket
                  </div>
                </div>
                <div className="bg-blue-600/20 border border-blue-400/30 rounded-lg p-3.5">
                  <div className="text-xs font-semibold text-blue-200">
                    Samadhan AI Intelligence Layer
                  </div>
                  <div className="text-xs text-slate-100 mt-1">
                    Multilingual NLP &rarr; Pattern Clustering &rarr; Root-Cause Diagnosis &rarr;
                    Preventive Action &rarr; Impact Measurement
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
                <div>
                  <div className="text-slate-400">Languages</div>
                  <div className="font-semibold text-white mt-0.5">Hindi &amp; English</div>
                </div>
                <div>
                  <div className="text-slate-400">Coverage</div>
                  <div className="font-semibold text-white mt-0.5 tabular-nums">12 MP Districts</div>
                </div>
                <div>
                  <div className="text-slate-400">Privacy</div>
                  <div className="font-semibold text-white mt-0.5">Auto PII Mask</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* End-to-End Flow Section */}
        <section id="workflow" className="max-w-[1200px] mx-auto px-6 py-12">
          <div className="max-w-2xl mb-8">
            <div className="text-xs font-medium text-blue-800">
              End-to-End Platform Workflow
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              How Samadhan AI Flows from Citizen Filing to Verified Prevention
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Every incoming grievance passes through five integrated stages so district collectors
              and department heads act on root causes rather than isolated symptoms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {FLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="glass-surface rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="text-xs font-semibold text-blue-700">{item.step}</div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.detail}</p>
                </div>
                <div className="pt-3 border-t border-slate-200/70 text-[11px] font-medium text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{item.outcome}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Asymmetric Bento Grid of Platform Modules */}
        <section id="modules" className="max-w-[1200px] mx-auto px-6 py-12">
          <div className="max-w-2xl mb-8">
            <div className="text-xs font-medium text-blue-800">
              Integrated Intelligence Modules
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Built for State Administrators &amp; District Nodal Officers
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-2 glass-surface rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-blue-800 text-xs font-semibold">
                <MapPin className="w-4 h-4" />
                Module 01 &middot; Geospatial Command Center
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                Real-Time Madhya Pradesh Hotspot Map &amp; Department Telemetry
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tracks total analyzed complaints, repeat rates, Z-score surge anomalies, and
                department performance across 12 Madhya Pradesh districts. Switch seamlessly between
                district clusters and individual village/ward problem coordinates via Google Maps.
              </p>
            </div>

            <div className="glass-surface rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-blue-800 text-xs font-semibold">
                <Languages className="w-4 h-4" />
                Module 02 &middot; Multilingual NLP
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                Hindi &amp; English Semantic Engine
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Detects language, fixes typos, extracts infrastructure entities, and matches
                semantically identical grievances across Hindi and English scripts.
              </p>
            </div>

            <div className="glass-surface rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-blue-800 text-xs font-semibold">
                <FileSearch className="w-4 h-4" />
                Module 03 &middot; Complaint Explorer
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                PII-Safe Bilingual Inspection
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Inspect original complaints beside normalized translations, AI summaries, and
                semantically linked records with automatic mobile and Aadhaar redaction.
              </p>
            </div>

            <div className="md:col-span-2 glass-surface rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-blue-800 text-xs font-semibold">
                <GitBranch className="w-4 h-4" />
                Module 04 &middot; Root-Cause &amp; Preventive Impact Tracker
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                Approve Interventions &amp; Measure Before-vs-After Repeat Reduction
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Promote diagnosed clusters into district engineering action plans, log nodal officer
                field progress, and measure post-intervention weekly complaint drops directly against
                pre-action baselines.
              </p>
            </div>
          </div>
        </section>

        {/* Proof of Impact Section */}
        <section id="impact" className="max-w-[1200px] mx-auto px-6 py-12">
          <div className="glass-dark text-slate-100 rounded-2xl p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <div className="text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5">
                <TrendingDown className="w-4 h-4" />
                Verified District Outcomes (Demonstration Corpus)
              </div>
              <h2 className="text-2xl font-bold text-white">
                Measurable Reduction in Repeat Public Grievances
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                When districts resolve systemic root causes—such as Tehsil mutation bottlenecks in
                Vidisha or e-Aushadhi buffer stockouts in Jabalpur—weekly repeat filings fall sharply.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-white text-slate-900 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                  Access Officer Command Portal
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                <div className="text-xs text-slate-400">Vidisha Revenue Disposal Camps</div>
                <div className="text-3xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
                  -88%
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Weekly repeat filings dropped from 5 to 0 after RCMS verification camp lock.
                </div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                <div className="text-xs text-slate-400">Jabalpur CHC e-Aushadhi Buffer</div>
                <div className="text-3xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
                  -75%
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Automated 25% stock reorder eliminated recurring anti-rabies vaccine stockouts.
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60 backdrop-blur-sm">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <strong className="text-slate-800">Samadhan AI</strong> &middot; Grievance Root-Cause
            Intelligence &amp; Repeat-Complaint Prevention Platform
          </div>
          <div>Designed for Public Service Management Department &amp; CM Helpline 181, MP</div>
        </div>
      </footer>
    </div>
  );
};
