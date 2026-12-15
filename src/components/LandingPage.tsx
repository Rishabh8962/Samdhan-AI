import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Bell,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  FileText,
  GitBranch,
  Landmark,
  LayoutDashboard,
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
import {
  AnimatedCounter,
  ParallaxScrollSection,
  ScrollProgressBeam,
  ScrollSlideReveal,
  Tilt3DCard,
} from './Motion3DPrimitives';

interface LandingPageProps {
  onGoToLogin: () => void;
  onEnterWorkspace: (initialModule?: string) => void;
  onOpenPublicPortal?: () => void;
}

const KEY_FEATURES = [
  {
    title: 'MP Digital Twin',
    desc: 'GeoJSON district boundaries, service layers & playback',
    detail:
      'Explore 12 monitored Madhya Pradesh districts with 2.5D isometric choropleth views, complaint-density heatmaps, historical 21-day playback, and side-by-side district comparison with zero citizen PII.',
    metric: '12 Districts · 4 Service Layers',
    icon: MapPin,
    iconBg: 'from-sky-500/25 to-blue-500/25 text-sky-300',
    targetModule: 'digital-twin',
  },
  {
    title: 'AI Governance Copilot',
    desc: 'Bilingual Hindi/English answers with record citations',
    detail:
      'Query recurring complaints in natural Hindi or English with voice input support. Every response distinguishes Observed Facts, AI Hypotheses, and Officer-Verified Findings with explicit record citations.',
    metric: 'Hindi & English · Grounded Citations',
    icon: MessageSquareText,
    iconBg: 'from-blue-500/25 to-cyan-500/25 text-cyan-300',
    targetModule: 'copilot',
  },
  {
    title: 'Root-Cause Knowledge Graph',
    desc: 'Interactive graph linking complaints to interventions',
    detail:
      'Traverse causal paths connecting citizen filings, semantic clusters, departments, districts, and preventive actions using interactive Cytoscape layouts and PNG/JSON export.',
    metric: '7 Entity Types · Causal Paths',
    icon: GitBranch,
    iconBg: 'from-indigo-500/25 to-sky-500/25 text-indigo-300',
    targetModule: 'knowledge-graph',
  },
  {
    title: 'Predictive & What-If Lab',
    desc: 'Forecasts with uncertainty bounds & policy simulations',
    detail:
      'Anticipate 7, 14, and 30-day grievance surges with 80%/95% confidence bands, emerging Z-score anomaly alerts, and counterfactual policy simulations clearly marked as statistical projections.',
    metric: '7–30 Day Horizon · 95% CI',
    icon: TrendingUp,
    iconBg: 'from-emerald-500/25 to-teal-500/25 text-emerald-300',
    targetModule: 'predictive',
  },
  {
    title: 'Document OCR & Evidence',
    desc: 'Extracts field PDFs/scans flagged unverified till review',
    detail:
      'Upload PDF or scan evidence with magic-byte verification, automated Aadhaar/phone masking, and mandatory officer sign-off gates before extracted findings inform case records.',
    metric: 'Auto PII Mask · Officer Sign-Off',
    icon: FileText,
    iconBg: 'from-amber-500/25 to-orange-500/25 text-amber-300',
    targetModule: 'documents',
  },
  {
    title: 'Automated Escalations',
    desc: 'Configurable rules, SLA routing & officer approval gates',
    detail:
      'Configure threshold-based routing rules across departments with SLA hours, dry-run Test Run simulation, approval gates, and immutable execution history logs.',
    metric: 'SLA Routing · Dry-Run Tested',
    icon: Bell,
    iconBg: 'from-rose-500/25 to-pink-500/25 text-rose-300',
    targetModule: 'workflows',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Upload Grievance Data & Evidence',
    summary:
      'Ingest CM Helpline 181 CSV/JSON batches, multilingual text, voice transcripts, or field PDFs while automatically redacting citizen Aadhaar, phone, and email PII.',
    icon: CloudUpload,
    color: 'text-sky-300',
  },
  {
    step: '02',
    title: 'AI Analyzes & Groups Complaints',
    summary:
      'Cross-lingual embeddings group repeat complaints across Hindi, Hinglish, and English into semantic problem clusters and flag premature or low-quality closures.',
    icon: Brain,
    color: 'text-blue-300',
  },
  {
    step: '03',
    title: 'Maps Knowledge Graph & Root Causes',
    summary:
      'Connects recurring ward filings to shared infrastructure assets, seasonal cycles, and department bottlenecks inside the interactive Root-Cause Knowledge Graph.',
    icon: GitBranch,
    color: 'text-cyan-300',
  },
  {
    step: '04',
    title: 'Simulates & Triggers Preventive Workflows',
    summary:
      'Test counterfactual interventions in the What-If Simulator and route SLA-backed escalation rules with explicit human approval gates.',
    icon: Settings,
    color: 'text-amber-300',
  },
  {
    step: '05',
    title: 'Officers Verify & Measure Recurrence Drop',
    summary:
      'District nodal officers verify field root causes, log corrective engineering works, and track post-intervention repeat-complaint reduction on transparent scorecards.',
    icon: CheckCircle2,
    color: 'text-emerald-300',
  },
];

const EXPECTED_IMPACT = [
  {
    title: 'Fewer',
    subtitle: 'Repeat Complaints',
    icon: ArrowDown,
    color: 'text-sky-300',
  },
  {
    title: 'Faster',
    subtitle: 'Issue Identification',
    icon: Zap,
    color: 'text-blue-300',
  },
  {
    title: 'Higher',
    subtitle: 'Action Closure Quality',
    icon: Target,
    color: 'text-emerald-300',
  },
  {
    title: 'Clearer',
    subtitle: 'Public Accountability',
    icon: Users,
    color: 'text-amber-300',
  },
];

const TARGET_USERS = [
  'Public Service Management Department',
  'CM Helpline 181 Nodal Cell',
  'Government Line Departments',
  'District Administrations & Audit Teams',
];

const PREVIEW_NAV = [
  {
    id: 'command-center',
    label: 'Command',
    hint: 'Live MP Geospatial Overview',
    spotlight: 'Cross-district repeat surge monitoring across 12 Madhya Pradesh districts',
    icon: LayoutDashboard,
  },
  {
    id: 'digital-twin',
    label: 'Digital Twin',
    hint: 'District GeoJSON & Playback',
    spotlight: '2.5D Isometric choropleth layer + 21-day historical playback timeline',
    icon: MapPin,
  },
  {
    id: 'copilot',
    label: 'AI Copilot',
    hint: 'Hindi & English DB Copilot',
    spotlight: 'Bilingual query engine citing Observed Facts vs AI Hypotheses',
    icon: MessageSquareText,
  },
  {
    id: 'knowledge-graph',
    label: 'Graph',
    hint: 'Root-Cause Causal Graph',
    spotlight: 'Interactive Cytoscape graph linking complaints to field interventions',
    icon: GitBranch,
  },
  {
    id: 'predictive',
    label: 'Forecasts',
    hint: 'Risk & Seasonal Projections',
    spotlight: '7/14/30-day grievance surge forecast with 95% confidence bands',
    icon: TrendingUp,
  },
  {
    id: 'interventions',
    label: 'Actions',
    hint: 'Preventive Action Tracking',
    spotlight: 'Officer-verified corrective action registry with before/after impact',
    icon: ShieldCheck,
  },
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
  onOpenPublicPortal,
}) => {
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activePreviewTab, setActivePreviewTab] = useState('command-center');
  const [previewDirection, setPreviewDirection] = useState(1);
  const [activeSpotlightIndex, setActiveSpotlightIndex] = useState(0);
  const [spotlightDirection, setSpotlightDirection] = useState(1);
  const [activeWorkflowStep, setActiveWorkflowStep] = useState(0);
  const [workflowDirection, setWorkflowDirection] = useState(1);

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

  // Scroll-linked hero parallax & pointer 3D parallax
  const heroRef = useRef<HTMLElement>(null);
  const { scrollY } = useScroll();
  const smoothScrollY = useSpring(scrollY, { stiffness: 120, damping: 24, mass: 0.3 });

  const backdropY = useTransform(smoothScrollY, [0, 900], [0, 190]);
  const backdropScale = useTransform(smoothScrollY, [0, 900], [1.04, 1.22]);
  const gridParallaxY = useTransform(smoothScrollY, [0, 900], [0, 110]);
  const heroTextY = useTransform(smoothScrollY, [0, 700], [0, -44]);
  const heroCardY = useTransform(smoothScrollY, [0, 700], [0, -76]);
  const heroCardScrollRotate = useTransform(smoothScrollY, [0, 700], [0, 4.5]);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothPointerX = useSpring(pointerX, { stiffness: 110, damping: 22 });
  const smoothPointerY = useSpring(pointerY, { stiffness: 110, damping: 22 });
  const orbParallaxX = useTransform(smoothPointerX, [-0.5, 0.5], [-34, 34]);
  const orbParallaxY = useTransform(smoothPointerY, [-0.5, 0.5], [-26, 26]);
  const inverseOrbX = useTransform(smoothPointerX, [-0.5, 0.5], [26, -26]);
  const inverseOrbY = useTransform(smoothPointerY, [-0.5, 0.5], [20, -20]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleHeroMouseLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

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

  const activeNavIndex = Math.max(
    0,
    PREVIEW_NAV.findIndex((n) => n.id === activePreviewTab),
  );
  const activeNavMeta = PREVIEW_NAV[activeNavIndex] || PREVIEW_NAV[0];
  const activeFeature = KEY_FEATURES[activeSpotlightIndex] || KEY_FEATURES[0];
  const activeStep = HOW_IT_WORKS[activeWorkflowStep] || HOW_IT_WORKS[0];

  const handleSelectPreviewTab = (nextId: string) => {
    const nextIdx = PREVIEW_NAV.findIndex((n) => n.id === nextId);
    setPreviewDirection(nextIdx >= activeNavIndex ? 1 : -1);
    setActivePreviewTab(nextId);
  };

  const handleSlideSpotlight = (delta: number) => {
    setSpotlightDirection(delta >= 0 ? 1 : -1);
    setActiveSpotlightIndex((prev) => (prev + delta + KEY_FEATURES.length) % KEY_FEATURES.length);
  };

  const handleSelectWorkflowStep = (nextIdx: number) => {
    setWorkflowDirection(nextIdx >= activeWorkflowStep ? 1 : -1);
    setActiveWorkflowStep(nextIdx);
  };

  return (
    <div
      id="home"
      className="min-h-screen relative overflow-x-hidden text-slate-100 flex flex-col bg-[#060D1A]"
      style={{
        background:
          'linear-gradient(165deg, #060D1A 0%, #0B1528 36%, #0F203D 70%, #071022 100%)',
      }}
    >
      <ScrollProgressBeam />

      {/* Multi-Layer 3D Parallax Hero Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[920px] overflow-hidden"
      >
        <motion.div
          style={{ y: backdropY, scale: backdropScale }}
          className="absolute inset-0 will-change-transform"
        >
          <img
            src="/assets/aistudio/Sanchi_Stupa_at_Golden_Sunset_69465d3c.png"
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[70%_25%] opacity-55"
          />
        </motion.div>

        {/* Ambient Parallax Depth Orbs */}
        <motion.div
          style={{ x: orbParallaxX, y: orbParallaxY }}
          className="absolute -top-24 -left-24 w-[520px] h-[520px] rounded-full bg-sky-500/20 blur-[110px] animate-hero-aurora will-change-transform"
        />
        <motion.div
          style={{ x: inverseOrbX, y: inverseOrbY }}
          className="absolute top-20 right-[-8%] w-[560px] h-[560px] rounded-full bg-blue-600/25 blur-[120px] animate-hero-aurora-alt will-change-transform"
        />

        {/* 3D Perspective Civic Coordinate Floor Grid */}
        <motion.div
          style={{ y: gridParallaxY, perspective: '900px' }}
          className="absolute inset-x-0 top-[300px] h-[520px] flex items-center justify-center opacity-35 will-change-transform"
        >
          <div
            className="w-[160%] h-full"
            style={{
              transform: 'rotateX(68deg) translateZ(-40px)',
              backgroundImage:
                'linear-gradient(to right, rgba(56, 189, 248, 0.20) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.16) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage:
                'radial-gradient(ellipse 68% 60% at 50% 45%, black 20%, transparent 80%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 60% at 50% 45%, black 20%, transparent 80%)',
            }}
          />
        </motion.div>

        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(6, 13, 26, 0.92) 0%, rgba(11, 21, 40, 0.78) 48%, rgba(15, 32, 61, 0.42) 80%, rgba(6, 13, 26, 0.62) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6, 13, 26, 0.45) 0%, rgba(11, 21, 40, 0.18) 48%, rgba(6, 13, 26, 0.90) 86%, #060D1A 100%)',
          }}
        />
      </div>

      {/* Dark Navy Frosted Header */}
      <motion.header
        initial={{ opacity: 0, y: -18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-3 z-40 max-w-[1260px] w-full mx-auto px-4 sm:px-6"
      >
        <div className="navy-sidebar rounded-2xl px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          <a
            href="#home"
            className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <path
                  d="M12 3L14.5 9.5L21 11L15.5 15.5L17 21L12 17.5L7 21L8.5 15.5L3 11L9.5 9.5L12 3Z"
                  fill="#38bdf8"
                />
                <circle cx="12" cy="12" r="2.5" fill="#ffffff" />
              </svg>
            </span>
            <span className="font-bold text-base sm:text-lg tracking-tight">Samadhan AI</span>
            <span className="hidden xl:inline text-slate-600 font-light" aria-hidden="true">
              |
            </span>
            <span className="hidden xl:inline text-xs font-medium text-slate-300">
              MP Governance Intelligence 2.0
            </span>
          </a>

          <nav
            aria-label="Primary Landing Navigation"
            className="hidden md:flex items-center gap-1.5 text-xs sm:text-sm font-medium"
          >
            <a
              href="#home"
              className="px-3 py-1.5 rounded-lg bg-sky-500/20 text-sky-200 border border-sky-400/30 font-semibold whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#features"
              className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            {onOpenPublicPortal && (
              <button
                type="button"
                onClick={onOpenPublicPortal}
                className="px-3 py-1.5 rounded-lg text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/15 transition-colors whitespace-nowrap shrink-0"
              >
                Public Portal
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToLogin}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-100 bg-[#111E35] hover:bg-slate-800 border border-slate-600 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 text-sky-400" />
              <span>Officer Login</span>
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onEnterWorkspace('command-center')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 border border-sky-400/40 rounded-xl shadow-md transition-colors whitespace-nowrap shrink-0"
            >
              Get a Demo
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
            <button
              type="button"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-xl text-white bg-[#111E35] hover:bg-slate-800 border border-slate-700"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="md:hidden mt-2 navy-sidebar rounded-2xl p-3 space-y-1.5 text-sm text-white"
            >
              {[
                { label: 'Home', href: '#home' },
                { label: 'Capabilities', href: '#features' },
                { label: 'Workflow', href: '#how-it-works' },
                { label: 'Impact', href: '#impact' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="block px-3 py-2 rounded-lg hover:bg-slate-800 font-medium"
                >
                  {item.label}
                </a>
              ))}
              {onOpenPublicPortal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenPublicPortal();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-emerald-300 hover:bg-emerald-500/15 font-medium"
                >
                  Public Transparency Portal
                </button>
              )}
              <div className="pt-2 border-t border-slate-700/80 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onEnterWorkspace('command-center');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 rounded-xl"
                >
                  Get a Demo
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <main className="relative z-10 flex-1 max-w-[1260px] w-full mx-auto px-4 sm:px-6 pb-16 space-y-14">
        {/* HERO SECTION — Multi-Layer 3D Parallax + Animated Showcase */}
        <section
          ref={heroRef}
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={handleHeroMouseLeave}
          className="pt-8 lg:pt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center perspective-1400"
        >
          {/* Left Hero Column with Differential Scroll Parallax */}
          <motion.div
            style={{ y: heroTextY }}
            className="lg:col-span-5 space-y-5 text-white will-change-transform"
          >
            <motion.div
              initial={{ opacity: 0, x: -34 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full navy-glass text-xs font-medium text-sky-200"
            >
              <Landmark className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Madhya Pradesh Governance Intelligence 2.0</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 28, rotateX: 22 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight leading-[1.10] [text-wrap:balance]"
            >
              Turn Public Complaints into Lasting{' '}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-blue-400 bg-clip-text text-transparent">
                Solutions
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg"
            >
              An AI-powered governance platform combining an interactive MP Digital Twin, bilingual
              Copilot, root-cause knowledge graph, predictive forecasting, and automated escalations.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onEnterWorkspace('command-center')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl shadow-[0_12px_30px_-8px_rgba(2,132,199,0.75)] hover:bg-sky-500 transition-colors whitespace-nowrap"
              >
                Get a Demo
                <ArrowRight className="w-4 h-4" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setOverviewOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium navy-glass text-slate-100 rounded-xl hover:bg-slate-800/80 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-sky-400 text-sky-400" />
                Watch Overview
              </motion.button>
              {onOpenPublicPortal && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onOpenPublicPortal}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium bg-emerald-500/15 text-emerald-200 border border-emerald-400/35 rounded-xl hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                >
                  Citizen Transparency Portal
                </motion.button>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.34 }}
              className="pt-1 flex items-center gap-3 text-xs text-slate-300"
            >
              <Lock className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Department or District Nodal Officer?</span>
              <button
                type="button"
                onClick={onGoToLogin}
                className="font-semibold text-sky-300 underline underline-offset-4 hover:text-sky-200 transition-colors whitespace-nowrap"
              >
                Sign in with RBAC Role &rarr;
              </button>
            </motion.div>
          </motion.div>

          {/* Right 3D Interactive Command Center Preview */}
          <motion.div
            style={{ y: heroCardY, rotateX: heroCardScrollRotate }}
            initial={{ opacity: 0, x: 64, rotateY: -15, rotateX: 8, scale: 0.92 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, rotateX: 0, scale: 1 }}
            transition={{ duration: 0.85, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 will-change-transform"
          >
            <Tilt3DCard maxTilt={6.5} liftZ={20} glare className="rounded-2xl">
              <div className="glass-3d-frame rounded-2xl p-3 sm:p-4 relative overflow-hidden preserve-3d">
                {/* Specular Sweep Across 3D Frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-sky-300/10 to-transparent skew-x-[-20deg] animate-hero-sweep"
                />

                <div className="rounded-xl overflow-hidden border border-slate-700/80 bg-[#081224]/95 flex flex-col sm:flex-row min-h-[410px] preserve-3d">
                  {/* Mini Left Sidebar */}
                  <div className="hidden sm:flex sm:w-[148px] shrink-0 bg-[#060D1A] border-r border-slate-800 text-white p-3 flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-800">
                        <span className="w-6 h-6 rounded-md bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 font-bold text-xs">
                          S
                        </span>
                        <span className="text-xs font-semibold truncate">Samadhan 2.0</span>
                      </div>
                      <div className="space-y-1">
                        {PREVIEW_NAV.map((item) => {
                          const Icon = item.icon;
                          const active = activePreviewTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectPreviewTab(item.id)}
                              className={`relative w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors text-left whitespace-nowrap ${
                                active
                                  ? 'text-sky-100 font-semibold'
                                  : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="hero-preview-tab-bg"
                                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                                  className="absolute inset-0 rounded-lg bg-sky-500/25 border border-sky-400/40"
                                />
                              )}
                              <Icon className="w-3.5 h-3.5 shrink-0 relative z-10" />
                              <span className="truncate relative z-10">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onEnterWorkspace(activePreviewTab)}
                      className="mt-3 w-full py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-semibold text-white text-center transition-colors whitespace-nowrap"
                    >
                      Open {activeNavMeta.label} &rarr;
                    </motion.button>
                  </div>

                  {/* Main Live Preview Canvas with Layered 3D Z-Planes */}
                  <div className="flex-1 min-w-0 p-3.5 space-y-3 bg-[#0B1528]/90 preserve-3d">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          Samadhan AI Command Preview
                        </div>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.div
                            key={activeNavMeta.id}
                            initial={{ opacity: 0, x: previewDirection * 28 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: previewDirection * -28 }}
                            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                            className="text-[10px] font-medium text-sky-300 truncate"
                          >
                            {activeNavMeta.hint} &middot; {activeNavMeta.spotlight}
                          </motion.div>
                        </AnimatePresence>
                      </div>
                      <button
                        type="button"
                        aria-label="Expand full Samadhan AI Workspace"
                        onClick={() => onEnterWorkspace(activePreviewTab)}
                        className="p-1.5 rounded-lg bg-[#111E35] hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors shrink-0"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* 4 Live Animated KPI Glass Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 depth-layer-1">
                      <motion.div
                        whileHover={{ y: -2, scale: 1.03 }}
                        transition={{ duration: 0.16 }}
                        className="navy-glass rounded-xl p-2.5"
                      >
                        <div className="text-[10px] font-medium text-slate-400 leading-tight">
                          Total Complaints
                        </div>
                        <div className="text-base font-bold font-mono text-white tabular-nums mt-1">
                          <AnimatedCounter value={dashboardKpis.totalComplaints} />
                        </div>
                      </motion.div>
                      <motion.div
                        whileHover={{ y: -2, scale: 1.03 }}
                        transition={{ duration: 0.16 }}
                        className="navy-glass rounded-xl p-2.5"
                      >
                        <div className="text-[10px] font-medium text-slate-400 leading-tight">
                          Repeat Cases
                        </div>
                        <div className="text-base font-bold font-mono text-white tabular-nums mt-1">
                          <AnimatedCounter value={dashboardKpis.repeatComplaints} />
                          <span className="text-[10px] font-semibold text-rose-400 ml-1">
                            {dashboardKpis.repeatPct}%
                          </span>
                        </div>
                      </motion.div>
                      <motion.div
                        whileHover={{ y: -2, scale: 1.03 }}
                        transition={{ duration: 0.16 }}
                        className="navy-glass rounded-xl p-2.5"
                      >
                        <div className="text-[10px] font-medium text-slate-400 leading-tight">
                          Root Clusters
                        </div>
                        <div className="text-base font-bold font-mono text-sky-300 tabular-nums mt-1">
                          <AnimatedCounter value={dashboardKpis.clusters} />
                        </div>
                      </motion.div>
                      <motion.div
                        whileHover={{ y: -2, scale: 1.03 }}
                        transition={{ duration: 0.16 }}
                        className="navy-glass rounded-xl p-2.5"
                      >
                        <div className="text-[10px] font-medium text-slate-400 leading-tight">
                          Active Actions
                        </div>
                        <div className="text-base font-bold font-mono text-emerald-300 tabular-nums mt-1">
                          <AnimatedCounter value={dashboardKpis.actionsInProgress} />
                        </div>
                      </motion.div>
                    </div>

                    {/* LIVE Google Maps Viewport + Dynamic Top Issue Categories */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch depth-layer-2">
                      <div className="md:col-span-7">
                        <LandingLiveMap
                          districts={mpDistricts}
                          problemLocations={problemLocations}
                          onOpenWorkspace={onEnterWorkspace}
                        />
                      </div>

                      <div className="md:col-span-5 navy-glass rounded-xl p-3 flex flex-col justify-between">
                        <div>
                          <div className="text-[11px] font-semibold text-slate-100 mb-2.5">
                            Top Issue Categories
                          </div>
                          <div className="space-y-2.5">
                            {categoryBars.map((cat, idx) => (
                              <div key={cat.label} className="space-y-1">
                                <div className="flex items-center justify-between text-[10px] text-slate-300">
                                  <span className="truncate pr-1.5 font-medium">{cat.label}</span>
                                  <span className="font-mono font-semibold tabular-nums text-white shrink-0">
                                    {cat.pct}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                  <motion.div
                                    initial={{ scaleX: 0 }}
                                    animate={{ scaleX: 1 }}
                                    transition={{
                                      duration: 0.8,
                                      delay: 0.35 + idx * 0.08,
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                    className="h-full origin-left rounded-full bg-gradient-to-r from-sky-500 to-cyan-300"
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
                          className="mt-3 pt-2 border-t border-slate-700/80 w-full flex items-center justify-between text-[10px] font-semibold text-sky-300 hover:text-sky-200 transition-colors"
                        >
                          <span>Explore All Grievances</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          </motion.div>
        </section>

        {/* KEY FEATURES SECTION — 3D Tilt Cards + Interactive Sliding Spotlight */}
        <ParallaxScrollSection yRange={[36, -16]} rotateXRange={[4, 0]}>
          <section id="features" className="navy-glass-elevated rounded-3xl p-6 sm:p-8 space-y-6">
            <ScrollSlideReveal direction="up" distance={34}>
              <div className="flex items-center gap-4">
                <div className="h-px flex-1 bg-slate-700/70" />
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight whitespace-nowrap">
                  Samadhan 2.0 Capabilities
                </h2>
                <div className="h-px flex-1 bg-slate-700/70" />
              </div>
            </ScrollSlideReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
              {KEY_FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                const isSpotlight = idx === activeSpotlightIndex;
                return (
                  <ScrollSlideReveal
                    key={feat.title}
                    direction={idx % 2 === 0 ? 'up' : 'zoom-3d'}
                    delay={idx * 0.05}
                    distance={44}
                  >
                    <Tilt3DCard maxTilt={11} liftZ={16} glare className="h-full rounded-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          setSpotlightDirection(idx >= activeSpotlightIndex ? 1 : -1);
                          setActiveSpotlightIndex(idx);
                          onEnterWorkspace(feat.targetModule);
                        }}
                        onMouseEnter={() => {
                          if (idx !== activeSpotlightIndex) {
                            setSpotlightDirection(idx >= activeSpotlightIndex ? 1 : -1);
                            setActiveSpotlightIndex(idx);
                          }
                        }}
                        className={`w-full h-full navy-glass rounded-2xl p-4 text-center flex flex-col items-center justify-between gap-3 transition-colors ${
                          isSpotlight ? 'border-sky-400/60' : 'hover:border-sky-400/45'
                        }`}
                      >
                        <div
                          className={`w-11 h-11 rounded-xl bg-gradient-to-br ${feat.iconBg} border border-slate-700/80 flex items-center justify-center shadow-sm`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="text-sm font-bold text-white leading-snug">
                            {feat.title}
                          </h3>
                          <p className="text-xs text-slate-300 leading-relaxed">{feat.desc}</p>
                        </div>
                        <div
                          className={`h-0.5 rounded-full transition-all duration-300 ${
                            isSpotlight ? 'w-14 bg-sky-400' : 'w-8 bg-sky-400/50'
                          }`}
                        />
                      </button>
                    </Tilt3DCard>
                  </ScrollSlideReveal>
                );
              })}
            </div>

            {/* Interactive Module Spotlight Slider */}
            <div className="bg-[#081224]/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="text-xs font-medium text-sky-300">
                  Interactive Module Spotlight &middot; {activeSpotlightIndex + 1} of{' '}
                  {KEY_FEATURES.length}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous capability slide"
                    onClick={() => handleSlideSpotlight(-1)}
                    className="p-1.5 rounded-lg bg-[#111E35] border border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-sky-400/50 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next capability slide"
                    onClick={() => handleSlideSpotlight(1)}
                    className="p-1.5 rounded-lg bg-[#111E35] border border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-sky-400/50 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeFeature.title}
                  initial={{ opacity: 0, x: spotlightDirection * 84, rotateY: spotlightDirection * -6 }}
                  animate={{ opacity: 1, x: 0, rotateY: 0 }}
                  exit={{ opacity: 0, x: spotlightDirection * -84, rotateY: spotlightDirection * 6 }}
                  transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                      <span className="text-base font-bold text-white">{activeFeature.title}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="text-sky-300 font-medium">{activeFeature.metric}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {activeFeature.detail}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03, x: 2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => onEnterWorkspace(activeFeature.targetModule)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-xl transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
                  >
                    Open {activeFeature.title}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </motion.button>
                </motion.div>
              </AnimatePresence>
            </div>
          </section>
        </ParallaxScrollSection>

        {/* HOW IT WORKS SECTION — Sequential Directional Slide + Interactive Stage Slider */}
        <section id="how-it-works" className="space-y-5">
          <ScrollSlideReveal direction="up" distance={34}>
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-slate-700/70" />
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight whitespace-nowrap">
                How It Works
              </h2>
              <div className="h-px flex-1 bg-slate-700/70" />
            </div>
          </ScrollSlideReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch">
            {HOW_IT_WORKS.map((step, idx) => {
              const Icon = step.icon;
              const isSelected = activeWorkflowStep === idx;
              return (
                <ScrollSlideReveal
                  key={step.title}
                  direction="left"
                  delay={idx * 0.08}
                  distance={52}
                  className="h-full"
                >
                  <div className="flex items-center gap-2 h-full">
                    <Tilt3DCard maxTilt={9} liftZ={12} glare className="flex-1 h-full rounded-2xl">
                      <button
                        type="button"
                        onClick={() => handleSelectWorkflowStep(idx)}
                        className={`w-full h-full navy-glass rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2.5 transition-colors ${
                          isSelected ? 'border-sky-400/60 bg-sky-500/10' : 'hover:border-sky-400/40'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-sky-300 tabular-nums">
                          Stage {step.step}
                        </div>
                        <div className="w-10 h-10 rounded-full bg-[#0B1528] border border-slate-700 shadow-sm flex items-center justify-center">
                          <Icon className={`w-5 h-5 ${step.color}`} />
                        </div>
                        <div className="text-xs font-bold text-slate-100 leading-snug">
                          {step.title}
                        </div>
                      </button>
                    </Tilt3DCard>
                    {idx < HOW_IT_WORKS.length - 1 && (
                      <ArrowRight
                        className="hidden lg:block w-4 h-4 text-sky-400/70 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </ScrollSlideReveal>
              );
            })}
          </div>

          {/* Sliding Stage Operational Detail Card */}
          <div className="navy-glass rounded-2xl p-4 sm:px-6 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeStep.step}
                initial={{ opacity: 0, x: workflowDirection * 72 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: workflowDirection * -72 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-sky-300">
                    Stage {activeStep.step} &middot; {activeStep.title}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
                    {activeStep.summary}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {HOW_IT_WORKS.map((s, idx) => (
                    <button
                      key={s.step}
                      type="button"
                      aria-label={`Select Stage ${s.step}: ${s.title}`}
                      onClick={() => handleSelectWorkflowStep(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeWorkflowStep
                          ? 'w-7 bg-sky-400'
                          : 'w-2.5 bg-slate-600 hover:bg-slate-500'
                      }`}
                    />
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* EXPECTED IMPACT & TARGET USERS — Opposed Horizontal Scroll Slides */}
        <section id="impact" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <ScrollSlideReveal
            direction="left"
            distance={68}
            className="lg:col-span-7 h-full"
          >
            <Tilt3DCard maxTilt={6} liftZ={12} glare className="h-full rounded-2xl">
              <div className="h-full navy-glass rounded-2xl p-6 flex flex-col justify-between space-y-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <h2 className="text-lg font-bold text-white">Expected Impact</h2>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-700/80">
                  {EXPECTED_IMPACT.map((item) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={item.subtitle}
                        whileHover={{ y: -3, scale: 1.04 }}
                        transition={{ duration: 0.18 }}
                        className="pt-3 sm:pt-0 sm:px-3 first:pt-0 first:pl-0 flex flex-col items-center text-center gap-1.5"
                      >
                        <Icon className={`w-5 h-5 ${item.color}`} />
                        <div className="text-sm font-bold text-white">{item.title}</div>
                        <div className="text-xs text-slate-300 leading-snug">{item.subtitle}</div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </Tilt3DCard>
          </ScrollSlideReveal>

          <ScrollSlideReveal
            direction="right"
            distance={68}
            delay={0.08}
            className="lg:col-span-5 h-full"
          >
            <Tilt3DCard maxTilt={6} liftZ={12} glare className="h-full rounded-2xl">
              <div className="h-full navy-glass rounded-2xl p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center">
                    <Target className="w-4 h-4" />
                  </div>
                  <h2 className="text-lg font-bold text-white">Target Users</h2>
                </div>

                <ul className="space-y-2.5">
                  {TARGET_USERS.map((user) => (
                    <li key={user} className="flex items-center gap-2.5 text-sm text-slate-200">
                      <Check className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>{user}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Tilt3DCard>
          </ScrollSlideReveal>
        </section>

        {/* PRE-FOOTER CALL TO ACTION BANNER — 3D Zoom Reveal + Tilt */}
        <ScrollSlideReveal direction="zoom-3d" distance={48}>
          <Tilt3DCard maxTilt={4.5} liftZ={10} glare className="rounded-2xl">
            <section className="navy-sidebar rounded-2xl p-5 sm:px-8 sm:py-6 flex flex-wrap items-center justify-between gap-4 text-white">
              <div className="flex flex-wrap items-center gap-4">
                <svg
                  viewBox="0 0 90 54"
                  className="w-12 h-8 text-sky-300/90 shrink-0 animate-hero-float"
                  aria-hidden="true"
                >
                  <path
                    d="M12,30 L26,20 L38,6 L50,8 L55,18 L78,16 L84,26 L70,36 L54,46 L38,40 L20,42 Z"
                    fill="currentColor"
                    fillOpacity="0.9"
                  />
                </svg>
                <div className="text-lg sm:text-xl font-bold tracking-tight">Samadhan AI 2.0</div>
                <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                  |
                </span>
                <p className="text-xs sm:text-sm text-slate-300">
                  Identify the Problem. Fix the Root Cause. Prevent Repetition.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onOpenPublicPortal && (
                  <button
                    type="button"
                    onClick={onOpenPublicPortal}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 rounded-xl transition-colors whitespace-nowrap"
                  >
                    Public Portal
                  </button>
                )}
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 bg-[#111E35] hover:bg-slate-800 border border-slate-600 rounded-xl transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4 text-sky-400" />
                  Officer Login
                </button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onEnterWorkspace('command-center')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-500 shadow-md transition-colors whitespace-nowrap"
                >
                  Get a Demo
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </div>
            </section>
          </Tilt3DCard>
        </ScrollSlideReveal>
      </main>

      {/* OFFICIAL-STYLE STRUCTURED DARK NAVY FOOTER */}
      <footer className="relative z-10 crystal-glass-footer text-slate-300 mt-auto">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5 text-white">
              <span className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                  <path
                    d="M12 3L14.5 9.5L21 11L15.5 15.5L17 21L12 17.5L7 21L8.5 15.5L3 11L9.5 9.5L12 3Z"
                    fill="#38bdf8"
                  />
                  <circle cx="12" cy="12" r="2.5" fill="#ffffff" />
                </svg>
              </span>
              <div>
                <div className="font-bold text-base tracking-tight">Samadhan AI 2.0</div>
                <div className="text-[11px] text-sky-300">
                  Turning Public Complaints into Smarter Solutions
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              Grievance root-cause intelligence, Digital Twin spatial analytics, and repeat-complaint
              prevention workbench built around Madhya Pradesh CM Helpline 181 workflows.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-white tracking-wide">Platform</h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <a href="#home" className="hover:text-white transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-white transition-colors">
                  Capabilities
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition-colors">
                  Workflow
                </a>
              </li>
              {onOpenPublicPortal && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenPublicPortal}
                    className="text-emerald-300 hover:text-emerald-200 transition-colors text-left"
                  >
                    Public Portal
                  </button>
                </li>
              )}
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

          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-semibold text-white tracking-wide">
              Samadhan 2.0 Modules
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('digital-twin')}
                  className="hover:text-white transition-colors text-left"
                >
                  MP Digital Twin
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('copilot')}
                  className="hover:text-white transition-colors text-left"
                >
                  AI Governance Copilot
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('knowledge-graph')}
                  className="hover:text-white transition-colors text-left"
                >
                  Root-Cause Knowledge Graph
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('predictive')}
                  className="hover:text-white transition-colors text-left"
                >
                  Predictive &amp; What-If Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="font-semibold text-sky-300 hover:text-sky-200 transition-colors text-left"
                >
                  Officer Portal Login &rarr;
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-semibold text-white tracking-wide">
              Governance &amp; Safeguards
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Automated PII Redaction on Ingestion</span>
              </li>
              <li className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>6-Tier Server-Enforced RBAC Access</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Human-in-the-Loop Hypothesis Audit</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>Zero-PII Digital Twin &amp; Public Portal</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800">
          <div className="max-w-[1260px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
            <div>
              &copy; 2026 Samadhan AI &middot; Madhya Pradesh Grievance Root-Cause Intelligence
            </div>
            <div className="text-center sm:text-right">
              Synthetic demonstration dataset for evaluation &middot; Not an official government portal
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive Overview Modal */}
      <AnimatePresence>
        {overviewOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Samadhan AI End-to-End Intelligence Lifecycle"
            className="fixed inset-0 z-50 bg-[#040914]/80 backdrop-blur-sm flex items-center justify-center p-4 perspective-1400"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, rotateX: 10, y: 20 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, rotateX: 6, y: 12 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="navy-glass-elevated rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-700/80">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    From Reactive Ticket Closing to Preventive Governance
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    How Samadhan AI 2.0 transforms public grievance operations across 6 core stages
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close overview dialog"
                  onClick={() => setOverviewOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  ['1. Multilingual & Voice NLP', 'Understands Hindi, English & Hinglish filings and automatically masks Aadhaar, mobile, and email PII.'],
                  ['2. MP Digital Twin & Clustering', 'Visualizes district boundaries, service layers, and semantic clusters with zero citizen PII exposed.'],
                  ['3. Resolution Quality & OCR', 'Flags premature closures and extracts evidence PDFs/scans marked unverified until officer review.'],
                  ['4. Knowledge Graph & Copilot', 'Maps causal paths across departments and answers bilingual officer queries with exact record citations.'],
                  ['5. Predictive & What-If Lab', 'Forecasts 7–30 day complaint load with uncertainty intervals and simulates preventive interventions.'],
                  ['6. Officer Verification & Security', 'Human officers verify root causes, trigger workflows, and monitor active sessions & RBAC audit logs.'],
                ].map(([title, body]) => (
                  <div key={title} className="bg-[#0B1528] border border-slate-700/80 rounded-xl p-3.5">
                    <div className="font-semibold text-sky-300">{title}</div>
                    <p className="text-slate-300 mt-1 leading-relaxed">{body}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/80">
                <button
                  type="button"
                  onClick={() => {
                    setOverviewOpen(false);
                    onGoToLogin();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-200 bg-sky-500/15 border border-sky-400/30 hover:bg-sky-500/25 rounded-lg"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Officer Login
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOverviewOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOverviewOpen(false);
                      onEnterWorkspace('command-center');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-500"
                  >
                    Launch Interactive Command Center
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
