import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Bell,
  Brain,
  Check,
  CheckCircle2,
  CloudUpload,
  FileText,
  GitBranch,
  Landmark,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Lock,
  LogIn,
  MapPin,
  Maximize2,
  Menu,
  MessageSquareText,
  Play,
  Settings,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { fetchDashboard } from '../api';
import type {
  DepartmentMetric,
  DistrictHotspotMetric,
  MapProblemLocation,
} from '../types';
import { LandingLiveMap } from './LandingLiveMap';

interface LandingPageProps {
  onGoToLogin: () => void;
  onEnterWorkspace: (initialModule?: string) => void;
}

const KEY_FEATURES = [
  {
    title: 'AI Complaint Analysis',
    desc: 'Understands Hindi, English & Hinglish filings',
    icon: MessageSquareText,
    iconBg: 'from-blue-500/25 to-indigo-500/25 text-blue-700',
    targetModule: 'complaints',
  },
  {
    title: 'Duplicate Detection',
    desc: 'Links repeated and similar grievances',
    icon: Layers,
    iconBg: 'from-violet-500/25 to-purple-500/25 text-violet-700',
    targetModule: 'complaints',
  },
  {
    title: 'Root-Cause Intelligence',
    desc: 'Detects patterns behind recurring failures',
    icon: Target,
    iconBg: 'from-rose-500/25 to-pink-500/25 text-rose-600',
    targetModule: 'clusters',
  },
  {
    title: 'Geospatial Analytics',
    desc: 'Maps live complaint hotspots across MP',
    icon: MapPin,
    iconBg: 'from-emerald-500/25 to-teal-500/25 text-emerald-700',
    targetModule: 'command-center',
  },
  {
    title: 'Smart Alerts',
    desc: 'Flags emerging district anomaly surges',
    icon: Bell,
    iconBg: 'from-amber-500/25 to-orange-500/25 text-amber-600',
    targetModule: 'command-center',
  },
  {
    title: 'AI Recommendations',
    desc: 'Suggests preventive actions for officers',
    icon: Lightbulb,
    iconBg: 'from-indigo-500/25 to-violet-500/25 text-indigo-700',
    targetModule: 'interventions',
  },
];

const HOW_IT_WORKS = [
  {
    title: 'Upload Grievance Data',
    icon: CloudUpload,
    color: 'text-blue-600',
  },
  {
    title: 'AI Analyzes & Groups Complaints',
    icon: Brain,
    color: 'text-indigo-600',
  },
  {
    title: 'Finds Patterns & Root Causes',
    icon: GitBranch,
    color: 'text-violet-600',
  },
  {
    title: 'Recommends Preventive Actions',
    icon: Settings,
    color: 'text-purple-600',
  },
  {
    title: 'Officers Take Action & Track Impact',
    icon: CheckCircle2,
    color: 'text-emerald-600',
  },
];

const EXPECTED_IMPACT = [
  {
    title: 'Fewer',
    subtitle: 'Repeat Complaints',
    icon: ArrowDown,
    color: 'text-purple-700',
  },
  {
    title: 'Faster',
    subtitle: 'Issue Identification',
    icon: Zap,
    color: 'text-blue-700',
  },
  {
    title: 'Higher',
    subtitle: 'Action Closure Rate',
    icon: Target,
    color: 'text-rose-600',
  },
  {
    title: 'Better',
    subtitle: 'Public Service Delivery',
    icon: Users,
    color: 'text-indigo-700',
  },
];

const TARGET_USERS = [
  'Public Service Management Department',
  'CM Helpline 181',
  'Government Line Departments',
  'District Administrations',
];

const PREVIEW_NAV = [
  { id: 'command-center', label: 'Dashboard', hint: 'Live MP Geospatial Overview', icon: LayoutDashboard },
  { id: 'complaints', label: 'Complaints', hint: 'Bilingual Explorer & Search', icon: FileText },
  { id: 'clusters', label: 'Patterns', hint: 'Semantic Root-Cause Clusters', icon: Layers },
  { id: 'resolution-quality', label: 'Root Causes', hint: 'Premature Closure Audit', icon: Target },
  { id: 'interventions', label: 'Actions', hint: 'Preventive Action Tracking', icon: ShieldCheck },
  { id: 'analytics', label: 'Reports', hint: 'Evaluation & Pilot Metrics', icon: TrendingUp },
];

const FALLBACK_CATEGORIES = [
  { label: 'Water Supply', pct: 28 },
  { label: 'Roads & Infrastructure', pct: 18 },
  { label: 'Electricity', pct: 14 },
  { label: 'Sanitation', pct: 11 },
  { label: 'Others', pct: 29 },
];

const DEPT_DISPLAY_NAMES: Record<string, string> = {
  'Public Health Engineering (PHE)': 'Water Supply (PHE)',
  'Energy Department': 'Energy & Power',
  'Urban Development & Housing': 'Urban Development',
  'Public Health & Family Welfare': 'Public Health',
  'Revenue Department': 'Revenue & Land',
  'School Education': 'School Education',
  'Public Works Department (PWD)': 'Roads & PWD',
};

function computeCategoryBars(departmentMetrics: DepartmentMetric[]) {
  if (!departmentMetrics.length) return FALLBACK_CATEGORIES;
  const totalAll = departmentMetrics.reduce((acc, d) => acc + d.total, 0);
  if (totalAll <= 0) return FALLBACK_CATEGORIES;

  const sorted = departmentMetrics.slice().sort((a, b) => b.total - a.total);
  const topFour = sorted.slice(0, 4);
  const items = topFour.map((d) => ({
    label: DEPT_DISPLAY_NAMES[d.department] || d.shortName || d.department,
    pct: Math.max(1, Math.round((d.total / totalAll) * 100)),
  }));
  const usedPct = items.reduce((sum, item) => sum + item.pct, 0);
  const othersPct = Math.max(0, 100 - usedPct);
  if (sorted.length > 4 || othersPct > 0) {
    items.push({ label: 'Others', pct: othersPct });
  }
  return items;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGoToLogin,
  onEnterWorkspace,
}) => {
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activePreviewTab, setActivePreviewTab] = useState('command-center');

  const [dashboardKpis, setDashboardKpis] = useState({
    totalComplaints: 520,
    repeatComplaints: 416,
    repeatPct: 80,
    clusters: 6,
    actionsInProgress: 4,
  });
  const [mpDistricts, setMpDistricts] = useState<DistrictHotspotMetric[]>([]);
  const [problemLocations, setProblemLocations] = useState<MapProblemLocation[]>([]);
  const [departmentMetrics, setDepartmentMetrics] = useState<DepartmentMetric[]>([]);

  useEffect(() => {
    fetchDashboard({})
      .then((res) => {
        const total = res.kpis.totalComplaintsAnalyzed || 520;
        const repeat = res.kpis.repeatComplaintsCount || 416;
        const pct = Math.round(res.kpis.repeatComplaintPercentage || 80);
        setDashboardKpis({
          totalComplaints: total,
          repeatComplaints: repeat,
          repeatPct: pct,
          clusters: res.kpis.uniqueComplaintClusters || 6,
          actionsInProgress:
            (res.kpis.preventiveActionsInProgress || 0) +
              (res.kpis.recommendationsAwaitingReview || 0) || 4,
        });
        setMpDistricts(res.mpDistricts || []);
        setProblemLocations(res.problemLocations || []);
        setDepartmentMetrics(res.departmentMetrics || []);
      })
      .catch(() => {
        // Keep seeded initial KPIs if server is warming up
      });
  }, []);

  const categoryBars = useMemo(
    () => computeCategoryBars(departmentMetrics),
    [departmentMetrics],
  );

  const activeNavMeta =
    PREVIEW_NAV.find((n) => n.id === activePreviewTab) || PREVIEW_NAV[0];

  return (
    <div
      id="home"
      className="min-h-screen relative overflow-x-hidden text-slate-900 flex flex-col"
      style={{
        background:
          'linear-gradient(160deg, #241e4e 0%, #524998 28%, #837fd0 54%, #9a96e2 76%, #5950b4 100%)',
      }}
    >
      {/* Full-Width Sanchi Stupa at Golden Sunset Hero & Landing Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[820px] overflow-hidden"
      >
        <img
          src="/assets/aistudio/Sanchi_Stupa_at_Golden_Sunset_69465d3c.png"
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-[70%_25%] scale-[1.01]"
        />
        {/* Left-to-right readability scrim for crisp white hero typography while keeping Sanchi Stupa vivid on the right */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(22, 18, 64, 0.80) 0%, rgba(38, 31, 96, 0.56) 44%, rgba(56, 48, 128, 0.22) 76%, rgba(28, 22, 74, 0.18) 100%)',
          }}
        />
        {/* Smooth bottom atmospheric fade into the crystal-glass landing sections */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(24, 19, 68, 0.28) 0%, rgba(44, 37, 108, 0.12) 48%, rgba(107, 101, 196, 0.78) 84%, #837fd0 100%)',
          }}
        />
      </div>

      {/* Crystal-Glass Official Header */}
      <header className="sticky top-3 z-40 max-w-[1260px] w-full mx-auto px-4 sm:px-6">
        <div className="crystal-glass-dark rounded-2xl px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          {/* Brand Identity */}
          <a
            href="#home"
            className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <path
                  d="M12 3L14.5 9.5L21 11L15.5 15.5L17 21L12 17.5L7 21L8.5 15.5L3 11L9.5 9.5L12 3Z"
                  fill="#fbbf24"
                />
                <circle cx="12" cy="12" r="2.5" fill="#ffffff" />
              </svg>
            </span>
            <span className="font-bold text-base sm:text-lg tracking-tight">Samadhan AI</span>
            <span className="hidden xl:inline text-white/35 font-light" aria-hidden="true">
              |
            </span>
            <span className="hidden xl:inline text-xs font-medium text-indigo-100/90">
              MP Grievance Intelligence Platform
            </span>
          </a>

          {/* Primary Navigation Links */}
          <nav
            aria-label="Primary Landing Navigation"
            className="hidden md:flex items-center gap-1.5 text-xs sm:text-sm font-medium"
          >
            <a
              href="#home"
              className="px-3.5 py-1.5 rounded-lg bg-white/95 text-indigo-950 font-semibold shadow-sm whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#features"
              className="px-3.5 py-1.5 rounded-lg text-white/90 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="px-3.5 py-1.5 rounded-lg text-white/90 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#impact"
              className="px-3.5 py-1.5 rounded-lg text-white/90 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
            >
              Impact
            </a>
          </nav>

          {/* Header Actions: Officer Login + Live Demo */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToLogin}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Officer Login</span>
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('command-center')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 border border-white/30 rounded-xl shadow-md transition-all whitespace-nowrap shrink-0"
            >
              Get a Demo
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-xl text-white bg-white/10 hover:bg-white/20 border border-white/20"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Glass Dropdown Menu */}
        {mobileNavOpen && (
          <div className="md:hidden mt-2 crystal-glass-dark rounded-2xl p-3 space-y-1.5 text-sm text-white">
            {[
              { label: 'Home', href: '#home' },
              { label: 'Features', href: '#features' },
              { label: 'How It Works', href: '#how-it-works' },
              { label: 'Impact', href: '#impact' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="block px-3 py-2 rounded-lg hover:bg-white/15 font-medium"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 border-t border-white/15 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onEnterWorkspace('command-center');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-indigo-950 bg-white rounded-xl"
              >
                Get a Demo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1 max-w-[1260px] w-full mx-auto px-4 sm:px-6 pb-14 space-y-10">
        {/* HERO SECTION */}
        <section className="pt-8 lg:pt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-5 space-y-5 text-white">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full crystal-glass-dark text-xs font-medium text-indigo-100">
              <Landmark className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>For a Better Madhya Pradesh</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.12] [text-wrap:balance] drop-shadow-sm">
              Turn Public Complaints into Lasting{' '}
              <span className="text-indigo-200">Solutions</span>
            </h1>

            <p className="text-sm sm:text-base text-indigo-50/95 leading-relaxed max-w-lg">
              An AI-powered platform that analyzes citizen grievances, identifies recurring
              service failures, finds likely root causes, and recommends preventive actions for
              Madhya Pradesh departments.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onEnterWorkspace('command-center')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-white text-indigo-950 rounded-xl shadow-lg hover:bg-indigo-50 transition-colors whitespace-nowrap"
              >
                Get a Demo
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOverviewOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium crystal-glass-dark text-white rounded-xl hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-white/85" />
                Watch Overview
              </button>
            </div>

            <div className="pt-1 flex items-center gap-3 text-xs text-indigo-100/90">
              <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Department or District Nodal Officer?</span>
              <button
                type="button"
                onClick={onGoToLogin}
                className="font-semibold text-white underline underline-offset-4 hover:text-amber-200 transition-colors whitespace-nowrap"
              >
                Sign in with RBAC Role &rarr;
              </button>
            </div>
          </div>

          {/* Right Crystal-Clear Glassmorphism Live Dashboard Preview */}
          <div className="lg:col-span-7">
            <div className="crystal-glass rounded-2xl p-3 sm:p-4">
              <div className="rounded-xl overflow-hidden border border-white/65 bg-white/45 backdrop-blur-md flex flex-col sm:flex-row min-h-[386px]">
                {/* Mini Left Indigo Glass Sidebar */}
                <div className="hidden sm:flex sm:w-[138px] shrink-0 crystal-glass-dark text-white p-3 flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 pb-3 mb-3 border-b border-white/15">
                      <span className="w-6 h-6 rounded-md bg-white/15 flex items-center justify-center text-amber-300 font-bold text-xs">
                        S
                      </span>
                      <span className="text-xs font-semibold truncate">Samadhan AI</span>
                    </div>
                    <div className="space-y-1">
                      {PREVIEW_NAV.map((item) => {
                        const Icon = item.icon;
                        const active = activePreviewTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActivePreviewTab(item.id)}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors text-left whitespace-nowrap ${
                              active
                                ? 'bg-white/25 text-white shadow-xs'
                                : 'text-indigo-100/85 hover:bg-white/10'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEnterWorkspace(activePreviewTab)}
                    className="mt-3 w-full py-1.5 px-2 rounded-lg bg-indigo-500/85 hover:bg-indigo-500 text-[10px] font-semibold text-white text-center transition-colors whitespace-nowrap"
                  >
                    Open {activeNavMeta.label} &rarr;
                  </button>
                </div>

                {/* Main Live Preview Canvas */}
                <div className="flex-1 min-w-0 p-3.5 space-y-3 bg-white/60">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        Samadhan AI Dashboard
                      </div>
                      <div className="text-[10px] font-medium text-indigo-800 truncate">
                        {activeNavMeta.hint}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Expand full Samadhan AI Workspace"
                      onClick={() => onEnterWorkspace(activePreviewTab)}
                      className="p-1.5 rounded-lg bg-white/85 hover:bg-white text-slate-700 border border-white shadow-xs transition-colors shrink-0"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 4 Live KPI Glass Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="crystal-glass-card rounded-xl p-2.5">
                      <div className="text-[10px] font-medium text-slate-600 leading-tight">
                        Total Complaints
                      </div>
                      <div className="text-base font-bold font-mono text-slate-900 tabular-nums mt-1">
                        {dashboardKpis.totalComplaints.toLocaleString()}
                      </div>
                    </div>
                    <div className="crystal-glass-card rounded-xl p-2.5">
                      <div className="text-[10px] font-medium text-slate-600 leading-tight">
                        Repeat Cases
                      </div>
                      <div className="text-base font-bold font-mono text-slate-900 tabular-nums mt-1">
                        {dashboardKpis.repeatComplaints}
                        <span className="text-[10px] font-semibold text-rose-600 ml-1">
                          {dashboardKpis.repeatPct}%
                        </span>
                      </div>
                    </div>
                    <div className="crystal-glass-card rounded-xl p-2.5">
                      <div className="text-[10px] font-medium text-slate-600 leading-tight">
                        Root Clusters
                      </div>
                      <div className="text-base font-bold font-mono text-slate-900 tabular-nums mt-1">
                        {dashboardKpis.clusters}
                      </div>
                    </div>
                    <div className="crystal-glass-card rounded-xl p-2.5">
                      <div className="text-[10px] font-medium text-slate-600 leading-tight">
                        Active Actions
                      </div>
                      <div className="text-base font-bold font-mono text-emerald-700 tabular-nums mt-1">
                        {dashboardKpis.actionsInProgress}
                      </div>
                    </div>
                  </div>

                  {/* LIVE Google Maps Viewport + Dynamic Top Issue Categories */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
                    <div className="md:col-span-7">
                      <LandingLiveMap
                        districts={mpDistricts}
                        problemLocations={problemLocations}
                        onOpenWorkspace={onEnterWorkspace}
                      />
                    </div>

                    <div className="md:col-span-5 crystal-glass-card rounded-xl p-3 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-800 mb-2.5">
                          Top Issue Categories
                        </div>
                        <div className="space-y-2.5">
                          {categoryBars.map((cat) => (
                            <div key={cat.label} className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-slate-700">
                                <span className="truncate pr-1.5 font-medium">{cat.label}</span>
                                <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                                  {cat.pct}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-indigo-100/90 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500"
                                  style={{ width: `${Math.min(100, Math.max(8, cat.pct * 2.4))}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onEnterWorkspace('complaints')}
                        className="mt-3 pt-2 border-t border-indigo-200/60 w-full flex items-center justify-between text-[10px] font-semibold text-indigo-800 hover:text-indigo-950 transition-colors"
                      >
                        <span>Explore All Grievances</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* KEY FEATURES SECTION */}
        <section id="features" className="crystal-glass rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-px flex-1 bg-white/50" />
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight whitespace-nowrap">
              Key Features
            </h2>
            <div className="h-px flex-1 bg-white/50" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {KEY_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <button
                  key={feat.title}
                  type="button"
                  onClick={() => onEnterWorkspace(feat.targetModule)}
                  className="crystal-glass-card rounded-2xl p-4 text-center flex flex-col items-center justify-between gap-3 hover:-translate-y-0.5 hover:bg-white/90 transition-all"
                >
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${feat.iconBg} border border-white flex items-center justify-center shadow-sm`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {feat.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                  <div className="w-8 h-0.5 rounded-full bg-indigo-400/50" />
                </button>
              );
            })}
          </div>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section id="how-it-works" className="space-y-5">
          <div className="flex items-center gap-4">
            <div className="h-px flex-1 bg-white/45" />
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight whitespace-nowrap">
              How It Works
            </h2>
            <div className="h-px flex-1 bg-white/45" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch">
            {HOW_IT_WORKS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="flex items-center gap-2">
                  <div className="flex-1 h-full crystal-glass-card rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-white/95 border border-indigo-100 shadow-sm flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${step.color}`} />
                    </div>
                    <div className="text-xs font-bold text-slate-900 leading-snug">
                      {step.title}
                    </div>
                  </div>
                  {idx < HOW_IT_WORKS.length - 1 && (
                    <ArrowRight
                      className="hidden lg:block w-4 h-4 text-white/85 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* EXPECTED IMPACT & TARGET USERS */}
        <section id="impact" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 crystal-glass-card rounded-2xl p-6 flex flex-col justify-between space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Expected Impact</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-indigo-200/70">
              {EXPECTED_IMPACT.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.subtitle}
                    className="pt-3 sm:pt-0 sm:px-3 first:pt-0 first:pl-0 flex flex-col items-center text-center gap-1.5"
                  >
                    <Icon className={`w-5 h-5 ${item.color}`} />
                    <div className="text-sm font-bold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-600 leading-snug">{item.subtitle}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 crystal-glass-card rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center">
                <Target className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Target Users</h2>
            </div>

            <ul className="space-y-2.5">
              {TARGET_USERS.map((user) => (
                <li key={user} className="flex items-center gap-2.5 text-sm text-slate-800">
                  <Check className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>{user}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* PRE-FOOTER CALL TO ACTION BANNER */}
        <section className="crystal-glass-dark rounded-2xl p-5 sm:px-8 sm:py-6 flex flex-wrap items-center justify-between gap-4 text-white">
          <div className="flex flex-wrap items-center gap-4">
            <svg
              viewBox="0 0 90 54"
              className="w-12 h-8 text-white/90 shrink-0"
              aria-hidden="true"
            >
              <path
                d="M12,30 L26,20 L38,6 L50,8 L55,18 L78,16 L84,26 L70,36 L54,46 L38,40 L20,42 Z"
                fill="currentColor"
                fillOpacity="0.9"
              />
            </svg>
            <div className="text-lg sm:text-xl font-bold tracking-tight">Samadhan AI</div>
            <span className="hidden sm:inline text-white/35" aria-hidden="true">
              |
            </span>
            <p className="text-xs sm:text-sm text-indigo-100">
              Identify the Problem. Fix the Root Cause. Prevent Repetition.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGoToLogin}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/30 rounded-xl transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Officer Login
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('command-center')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-white text-indigo-950 rounded-xl hover:bg-indigo-50 shadow-md transition-colors whitespace-nowrap"
            >
              Get a Demo
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* OFFICIAL-STYLE STRUCTURED CRYSTAL-GLASS FOOTER */}
      <footer className="relative z-10 crystal-glass-footer text-indigo-100 mt-auto">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* Column 1: Platform Identity */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5 text-white">
              <span className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                  <path
                    d="M12 3L14.5 9.5L21 11L15.5 15.5L17 21L12 17.5L7 21L8.5 15.5L3 11L9.5 9.5L12 3Z"
                    fill="#fbbf24"
                  />
                  <circle cx="12" cy="12" r="2.5" fill="#ffffff" />
                </svg>
              </span>
              <div>
                <div className="font-bold text-base tracking-tight">Samadhan AI</div>
                <div className="text-[11px] text-indigo-200">
                  Turning Public Complaints into Smarter Solutions
                </div>
              </div>
            </div>
            <p className="text-xs text-indigo-100/80 leading-relaxed max-w-sm">
              Grievance root-cause intelligence and repeat-complaint prevention platform
              designed for Madhya Pradesh CM Helpline 181, line departments, and district
              administrations.
            </p>
          </div>

          {/* Column 2: Platform Links */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-white tracking-wide">Platform</h3>
            <ul className="space-y-2 text-xs text-indigo-100/80">
              <li>
                <a href="#home" className="hover:text-white transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-white transition-colors">
                  Key Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#impact" className="hover:text-white transition-colors">
                  Expected Impact
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setOverviewOpen(true)}
                  className="hover:text-white transition-colors text-left"
                >
                  Overview Guide
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Workspace Modules & Login */}
          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-semibold text-white tracking-wide">
              Intelligence Modules
            </h3>
            <ul className="space-y-2 text-xs text-indigo-100/80">
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('command-center')}
                  className="hover:text-white transition-colors text-left"
                >
                  Live Command Center
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('complaints')}
                  className="hover:text-white transition-colors text-left"
                >
                  Bilingual Complaint Explorer
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('clusters')}
                  className="hover:text-white transition-colors text-left"
                >
                  Root-Cause Clusters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('resolution-quality')}
                  className="hover:text-white transition-colors text-left"
                >
                  Resolution Quality Audit
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="font-semibold text-amber-200 hover:text-white transition-colors text-left"
                >
                  Officer Portal Login &rarr;
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Governance & Safeguards */}
          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-semibold text-white tracking-wide">
              Governance &amp; Safeguards
            </h3>
            <ul className="space-y-2 text-xs text-indigo-100/80">
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Automated PII Redaction on Ingestion</span>
              </li>
              <li className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                <span>6-Tier Server-Enforced RBAC Access</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Human-in-the-Loop Hypothesis Audit</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>Live Google Maps Geospatial Tracking</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/15">
          <div className="max-w-[1260px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-indigo-200/80">
            <div>
              &copy; 2026 Samadhan AI &middot; Madhya Pradesh Grievance Root-Cause Intelligence
            </div>
            <div className="text-center sm:text-right">
              Synthetic demonstration dataset for CM Helpline 181 evaluation &middot; Not an official government portal
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive Overview Modal */}
      {overviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Samadhan AI End-to-End Intelligence Lifecycle"
          className="fixed inset-0 z-50 bg-indigo-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="crystal-glass-card rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-indigo-200/60">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  From Reactive Ticket Closing to Preventive Governance
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  How Samadhan AI transforms public grievance operations across 6 core stages
                </p>
              </div>
              <button
                type="button"
                aria-label="Close overview dialog"
                onClick={() => setOverviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                ['1. Multilingual NLP', 'Understands Hindi, English & Hinglish filings and automatically masks Aadhaar, mobile, and email PII.'],
                ['2. Semantic Clustering', 'Links identical service failures across scripts without merging or altering official records.'],
                ['3. Resolution Quality', 'Flags premature closures where similar issues recur within 14 days without inspection logs.'],
                ['4. Root-Cause Hypotheses', 'Synthesizes infrastructure & workflow causes with supporting evidence, alternatives, and missing proof.'],
                ['5. Officer Verification', 'Human officers Confirm, Partially Confirm, or Reject AI hypotheses with full audit logging.'],
                ['6. Impact Measurement', 'Tracks approved interventions and measures before-vs-after repeat complaint reductions.'],
              ].map(([title, body]) => (
                <div key={title} className="bg-white/75 border border-indigo-100 rounded-xl p-3.5">
                  <div className="font-semibold text-indigo-950">{title}</div>
                  <p className="text-slate-600 mt-1 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-indigo-200/60">
              <button
                type="button"
                onClick={() => {
                  setOverviewOpen(false);
                  onGoToLogin();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
              >
                <LogIn className="w-3.5 h-3.5" />
                Officer Login
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOverviewOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-white/70 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOverviewOpen(false);
                    onEnterWorkspace('command-center');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-700 text-white rounded-lg hover:bg-indigo-800"
                >
                  Launch Interactive Command Center
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
