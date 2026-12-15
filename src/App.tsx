import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bot,
  CheckSquare,
  Database,
  FileSearch,
  FileText,
  GitBranch,
  GitFork,
  Globe,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Plus,
  Shield,
  ShieldCheck,
  Sliders,
  TrendingUp,
  Workflow,
  X,
} from 'lucide-react';
import {
  createDemoSession,
  fetchDashboard,
  getAuthToken,
  logoutSessionApi,
  setAuthToken,
} from './api';
import { AnalyticsReportsView } from './components/AnalyticsReportsView';
import { ClustersView } from './components/ClustersView';
import { CommandCenterView } from './components/CommandCenterView';
import { ComplaintExplorerView } from './components/ComplaintExplorerView';
import { CopilotPanel } from './components/CopilotPanel';
import { CopilotView } from './components/CopilotView';
import { DatasetIngestionView } from './components/DatasetIngestionView';
import { DepartmentScorecardsView } from './components/DepartmentScorecardsView';
import { DigitalTwinView } from './components/DigitalTwinView';
import { DocumentIntelligenceView } from './components/DocumentIntelligenceView';
import { InterventionsView } from './components/InterventionsView';
import { KnowledgeGraphView } from './components/KnowledgeGraphView';
import { LandingPage } from './components/LandingPage';
import { LoginPage, type OfficerSession } from './components/LoginPage';
import { PredictiveView } from './components/PredictiveView';
import { PublicTransparencyPortal } from './components/PublicTransparencyPortal';
import { ResolutionQualityView } from './components/ResolutionQualityView';
import { SecurityCenterView } from './components/SecurityCenterView';
import { TaxonomyView } from './components/TaxonomyView';
import { WhatIfSimulatorView } from './components/WhatIfSimulatorView';
import { WorkflowBuilderView } from './components/WorkflowBuilderView';
import type { UserRole } from './types';

type AppPage = 'landing' | 'public' | 'login' | 'workspace';
type ActiveModule =
  | 'command-center'
  | 'digital-twin'
  | 'copilot'
  | 'complaints'
  | 'clusters'
  | 'knowledge-graph'
  | 'predictive'
  | 'what-if'
  | 'resolution-quality'
  | 'documents'
  | 'interventions'
  | 'scorecards'
  | 'workflows'
  | 'analytics'
  | 'ingestion'
  | 'taxonomy'
  | 'governance';

const DEFAULT_OFFICER_SESSION: OfficerSession = {
  id: 'USR-02',
  name: 'Dr. A. Raghuvanshi, IAS',
  role: 'State Administrator',
  email: 'ps.samadhan@mp.gov.in',
  departmentScope: 'All Line Departments',
  districtScope: 'All 12 Monitored MP Districts',
  active: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{
    id: ActiveModule;
    label: string;
    icon: React.FC<{ className?: string }>;
  }>;
}> = [
  {
    heading: 'Spatial & AI Copilot',
    items: [
      { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
      { id: 'digital-twin', label: 'MP Digital Twin', icon: Globe2 },
      { id: 'copilot', label: 'AI Governance Copilot', icon: Bot },
    ],
  },
  {
    heading: 'Root-Cause & Forecasting',
    items: [
      { id: 'complaints', label: 'Complaint Explorer', icon: FileSearch },
      { id: 'clusters', label: 'Root-Cause Clusters', icon: GitBranch },
      { id: 'knowledge-graph', label: 'Knowledge Graph', icon: Network },
      { id: 'predictive', label: 'Predictive Surges', icon: TrendingUp },
      { id: 'what-if', label: 'What-If Simulator', icon: Sliders },
    ],
  },
  {
    heading: 'Operations & Evidence',
    items: [
      { id: 'resolution-quality', label: 'Resolution Quality', icon: CheckSquare },
      { id: 'documents', label: 'Document OCR', icon: FileText },
      { id: 'interventions', label: 'Preventive Actions', icon: ShieldCheck },
      { id: 'scorecards', label: 'Dept Scorecards', icon: Award },
      { id: 'workflows', label: 'Escalation Workflows', icon: Workflow },
      { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    ],
  },
  {
    heading: 'Data & Security',
    items: [
      { id: 'ingestion', label: 'Dataset Ingestion', icon: Database },
      { id: 'taxonomy', label: 'Service Taxonomy', icon: GitFork },
      { id: 'governance', label: 'Security & Audit Center', icon: Shield },
    ],
  },
];

const VIEW_TITLES: Record<ActiveModule, string> = {
  'command-center': 'Command Center',
  'digital-twin': 'Madhya Pradesh Spatial Digital Twin',
  copilot: 'AI Governance Copilot & Voice Assistant',
  complaints: 'Complaint Intelligence Explorer',
  clusters: 'Root-Cause Clusters & Pattern Detection',
  'knowledge-graph': 'Grievance Root-Cause Knowledge Graph',
  predictive: 'Predictive Grievance Surge Intelligence',
  'what-if': 'What-If Governance Decision Simulator',
  'resolution-quality': 'Resolution-Quality Intelligence & Audit',
  documents: 'Document Intelligence & Evidence OCR',
  interventions: 'Preventive Interventions & Impact',
  scorecards: 'Department Accountability Scorecards',
  workflows: 'Automated Escalation Workflow Builder',
  analytics: 'AI Evaluation, Pilot Validation & Reports',
  ingestion: 'Dataset Ingestion & Batch Normalization',
  taxonomy: 'Configurable Service & Root-Cause Taxonomy',
  governance: 'Security & Governance Command Center',
};

const ALL_ROLES: UserRole[] = [
  'State Administrator',
  'District Officer',
  'Department Administrator',
  'Data Analyst',
  'Super Administrator',
  'Auditor',
];

function isValidModule(val?: string): val is ActiveModule {
  return Boolean(val && Object.prototype.hasOwnProperty.call(VIEW_TITLES, val));
}

export default function App() {
  const [page, setPage] = useState<AppPage>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'workspace';
      }
      if (params.get('public') === '1') {
        return 'public';
      }
    }
    return 'landing';
  });

  const [officerSession, setOfficerSession] = useState<OfficerSession>(DEFAULT_OFFICER_SESSION);
  const [activeModule, setActiveModule] = useState<ActiveModule>('command-center');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copilotDrawerOpen, setCopilotDrawerOpen] = useState(false);

  const [departments, setDepartments] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  const [explorerDistrict, setExplorerDistrict] = useState<string>('All');
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [interventionStatusFilter, setInterventionStatusFilter] = useState<string>('All');
  const [refreshToken, setRefreshToken] = useState<number>(0);
  const [ingestSignal, setIngestSignal] = useState<number>(0);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    if (page !== 'workspace') return;
    if (!getAuthToken()) {
      createDemoSession(officerSession.role)
        .then((session) => {
          setAuthToken(session.token);
          setOfficerSession(session.user);
        })
        .catch(() => {
          // Graceful fallback if auth status is unavailable
        });
    }
  }, [page, officerSession.role]);

  useEffect(() => {
    if (page !== 'workspace') return;
    fetchDashboard({})
      .then((res) => {
        setDepartments(res.filterOptions.departments);
        setDistricts(res.filterOptions.districts);
        setCategories(res.filterOptions.categories);
      })
      .catch(() => {
        // Handled within individual module views
      });
  }, [page, refreshToken]);

  const handleDataMutated = () => {
    setRefreshToken((t) => t + 1);
  };

  const handleLoginSuccess = (session: OfficerSession) => {
    setOfficerSession(session);
    setActiveModule('command-center');
    setPage('workspace');
  };

  const handleRoleSwitch = async (nextRole: UserRole) => {
    try {
      const session = await createDemoSession(nextRole);
      setAuthToken(session.token);
      setOfficerSession(session.user);
      setRefreshToken((t) => t + 1);
    } catch {
      // Ignore transient role switch failure
    }
  };

  const handleSignOut = async () => {
    try {
      if (getAuthToken()) {
        await logoutSessionApi();
      }
    } catch {
      // Proceed with local sign-out even if server session already expired
    }
    setAuthToken(null);
    setMobileMenuOpen(false);
    setCopilotDrawerOpen(false);
    setPage('landing');
  };

  const navigateToComplaints = (district?: string) => {
    setExplorerDistrict(district || 'All');
    setActiveModule('complaints');
    setMobileMenuOpen(false);
  };

  const navigateToCluster = (clusterId: string) => {
    setSelectedClusterId(clusterId);
    setActiveModule('clusters');
    setMobileMenuOpen(false);
    setCopilotDrawerOpen(false);
  };

  const navigateToInterventions = (statusFilter?: string) => {
    setInterventionStatusFilter(statusFilter || 'All');
    setActiveModule('interventions');
    setMobileMenuOpen(false);
  };

  const openLiveNlpIngest = () => {
    setActiveModule('complaints');
    setIngestSignal((s) => s + 1);
    setMobileMenuOpen(false);
  };

  const canIngestComplaints = [
    'Super Administrator',
    'State Administrator',
    'Department Administrator',
    'District Officer',
  ].includes(officerSession.role);

  const canVerifyClusters = canIngestComplaints;
  const canManageInterventions = canIngestComplaints;
  const canIngestDatasets = [...['Data Analyst'], ...(canIngestComplaints ? [officerSession.role] : [])].includes(
    officerSession.role,
  );
  const canManageTaxonomy = ['Super Administrator', 'State Administrator'].includes(
    officerSession.role,
  );

  if (page === 'landing') {
    return (
      <MotionConfig reducedMotion="user">
        <LandingPage
          onGoToLogin={() => setPage('login')}
          onOpenPublicPortal={() => setPage('public')}
          onEnterWorkspace={async (initialModule?: string) => {
            try {
              const session = await createDemoSession('State Administrator');
              setAuthToken(session.token);
              setOfficerSession(session.user);
            } catch {
              setOfficerSession(DEFAULT_OFFICER_SESSION);
            }
            setActiveModule(isValidModule(initialModule) ? initialModule : 'command-center');
            setPage('workspace');
          }}
        />
      </MotionConfig>
    );
  }

  if (page === 'public') {
    return (
      <MotionConfig reducedMotion="user">
        <PublicTransparencyPortal
          onBackToLanding={() => setPage('landing')}
          onGoToLogin={() => setPage('login')}
        />
      </MotionConfig>
    );
  }

  if (page === 'login') {
    return (
      <MotionConfig reducedMotion="user">
        <LoginPage
          onBackToLanding={() => setPage('landing')}
          onLoginSuccess={handleLoginSuccess}
        />
      </MotionConfig>
    );
  }

  const renderSidebarContent = (isMobile = false) => (
    <>
      <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setPage('landing')}
          className="text-left group"
        >
          <div className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap group-hover:text-sky-300 transition-colors">
            Samadhan AI 2.0
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            MP CM Helpline 181 Intelligence
          </div>
        </button>
        {isMobile && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-sky-300/75">
              {group.heading}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setActiveModule(item.id);
                    if (isMobile) setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-600/90 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="px-4 py-3.5 border-t border-slate-800/80 text-xs space-y-2.5">
        <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-3 space-y-1">
          <div className="font-semibold text-slate-100 truncate">{officerSession.name}</div>
          <div className="text-sky-300 text-[11px] truncate">{officerSession.role}</div>
          <div className="text-slate-400 text-[11px] truncate">{officerSession.districtScope}</div>
          <label htmlFor={`role-switch-${isMobile ? 'm' : 'd'}`} className="sr-only">
            Switch active RBAC demo role
          </label>
          <select
            id={`role-switch-${isMobile ? 'm' : 'd'}`}
            value={officerSession.role}
            onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
            className="mt-1.5 w-full px-2 py-1 text-[11px] navy-input rounded"
          >
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                Role: {r}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen navy-canvas-bg text-slate-100 flex">
        {/* Desktop Navy Glass Sidebar */}
        <aside
          aria-label="Primary Navigation"
          className="hidden lg:flex lg:flex-col lg:w-64 navy-sidebar text-slate-100 shrink-0 sticky top-0 h-screen"
        >
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile Sidebar Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.aside
                initial={{ x: -272 }}
                animate={{ x: 0 }}
                exit={{ x: -272 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-64 navy-sidebar text-slate-100 h-full flex flex-col z-10"
              >
                {renderSidebarContent(true)}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {mapsQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-40 bg-amber-500/15 border-b border-amber-400/35 px-4 sm:px-8 py-2.5 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                The free demo Google Maps quota has been exceeded.{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline text-amber-200 hover:text-white"
                >
                  Learn how to resolve Maps quota limits
                </a>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMapsQuotaExceeded(false)}
              className="text-xs font-medium text-amber-200 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Navy Glass Bar */}
        <header className="navy-sidebar border-b border-slate-800/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-200 hover:text-white rounded-md hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-sky-300 whitespace-nowrap hidden sm:inline">
                Samadhan AI
              </span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-100 truncate">
                {VIEW_TITLES[activeModule]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPage('public')}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              Public Portal
            </button>

            <button
              type="button"
              onClick={() => setCopilotDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5 text-sky-300" />
              AI Copilot
            </button>

            {canIngestComplaints && (
              <button
                type="button"
                onClick={openLiveNlpIngest}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Analyze New Complaint</span>
                <span className="sm:hidden">Ingest</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1440px] w-full mx-auto overflow-x-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, x: 26 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
          {activeModule === 'command-center' && (
            <CommandCenterView
              refreshToken={refreshToken}
              onNavigateToCluster={navigateToCluster}
              onNavigateToComplaints={navigateToComplaints}
              onNavigateToInterventions={navigateToInterventions}
              onNavigateToResolutionQuality={() => setActiveModule('resolution-quality')}
            />
          )}

          {activeModule === 'digital-twin' && (
            <DigitalTwinView
              onNavigateToComplaints={navigateToComplaints}
              onNavigateToCluster={navigateToCluster}
            />
          )}

          {activeModule === 'copilot' && (
            <CopilotView onNavigateToCluster={navigateToCluster} />
          )}

          {activeModule === 'complaints' && (
            <ComplaintExplorerView
              initialDistrict={explorerDistrict}
              departments={departments}
              districts={districts}
              categories={categories}
              canIngest={canIngestComplaints}
              onDataMutated={handleDataMutated}
              onNavigateToCluster={navigateToCluster}
              openIngestModalSignal={ingestSignal}
            />
          )}

          {activeModule === 'clusters' && (
            <ClustersView
              selectedClusterId={selectedClusterId}
              departments={departments}
              districts={districts}
              canVerify={canVerifyClusters}
              onDataMutated={handleDataMutated}
              onNavigateToInterventions={navigateToInterventions}
            />
          )}

          {activeModule === 'knowledge-graph' && (
            <KnowledgeGraphView
              districts={districts}
              onNavigateToCluster={navigateToCluster}
            />
          )}

          {activeModule === 'predictive' && <PredictiveView />}

          {activeModule === 'what-if' && (
            <WhatIfSimulatorView districts={districts} departments={departments} />
          )}

          {activeModule === 'resolution-quality' && (
            <ResolutionQualityView
              departments={departments}
              districts={districts}
              canReview={canVerifyClusters}
              onDataMutated={handleDataMutated}
            />
          )}

          {activeModule === 'documents' && (
            <DocumentIntelligenceView
              districts={districts}
              departments={departments}
              canUpload={canIngestComplaints}
            />
          )}

          {activeModule === 'interventions' && (
            <InterventionsView
              initialStatusFilter={interventionStatusFilter}
              canManage={canManageInterventions}
              onDataMutated={handleDataMutated}
            />
          )}

          {activeModule === 'scorecards' && <DepartmentScorecardsView />}

          {activeModule === 'workflows' && (
            <WorkflowBuilderView
              districts={districts}
              departments={departments}
              categories={categories}
              canManage={canManageTaxonomy}
            />
          )}

          {activeModule === 'analytics' && <AnalyticsReportsView />}

          {activeModule === 'ingestion' && (
            <DatasetIngestionView
              canIngest={canIngestDatasets}
              onDataMutated={handleDataMutated}
            />
          )}

          {activeModule === 'taxonomy' && <TaxonomyView canManage={canManageTaxonomy} />}

          {activeModule === 'governance' && (
            <SecurityCenterView currentUserRole={officerSession.role} />
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Global Persistent AI Governance Copilot Drawer */}
      <AnimatePresence>
        {copilotDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="AI Governance Copilot Drawer"
          >
            <motion.div
              initial={{ x: 460 }}
              animate={{ x: 0 }}
              exit={{ x: 460 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="navy-sidebar w-full max-w-xl h-full overflow-y-auto border-l border-slate-700/80 p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800">
                <div>
                  <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                    <Bot className="w-4 h-4" />
                    Global AI Governance Copilot
                  </div>
                  <h2 className="text-base font-semibold text-slate-100 mt-0.5">
                    Hindi &amp; English Decision Assistant
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close Copilot drawer"
                  onClick={() => setCopilotDrawerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <CopilotPanel compact onNavigateToCluster={navigateToCluster} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
