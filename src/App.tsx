import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FileSearch,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { fetchDashboard } from './api';
import { ClustersView } from './components/ClustersView';
import { CommandCenterView } from './components/CommandCenterView';
import { ComplaintExplorerView } from './components/ComplaintExplorerView';
import { InterventionsView } from './components/InterventionsView';
import { LandingPage } from './components/LandingPage';
import { LoginPage, type OfficerSession } from './components/LoginPage';

type AppPage = 'landing' | 'login' | 'workspace';
type ActiveModule = 'command-center' | 'complaints' | 'clusters' | 'interventions';

const DEFAULT_OFFICER_SESSION: OfficerSession = {
  name: 'Dr. A. Raghuvanshi, IAS',
  role: 'Senior State Administrator',
  email: 'ps.samadhan@mp.gov.in',
  jurisdiction: 'All 12 Monitored MP Districts',
};

const NAV_ITEMS: Array<{
  id: ActiveModule;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
  { id: 'complaints', label: 'Complaint Explorer', icon: FileSearch },
  { id: 'clusters', label: 'Root-Cause Clusters', icon: GitBranch },
  { id: 'interventions', label: 'Preventive Actions', icon: ShieldCheck },
];

const VIEW_TITLES: Record<ActiveModule, string> = {
  'command-center': 'Command Center',
  complaints: 'Complaint Intelligence Explorer',
  clusters: 'Root-Cause Clusters & Pattern Detection',
  interventions: 'Preventive Interventions & Impact',
};

export default function App() {
  const [page, setPage] = useState<AppPage>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'workspace';
      }
    }
    return 'landing';
  });

  const [officerSession, setOfficerSession] = useState<OfficerSession>(DEFAULT_OFFICER_SESSION);
  const [activeModule, setActiveModule] = useState<ActiveModule>('command-center');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const handleSignOut = () => {
    setMobileMenuOpen(false);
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

  if (page === 'landing') {
    return (
      <LandingPage
        onGoToLogin={() => setPage('login')}
        onEnterWorkspace={() => {
          setOfficerSession(DEFAULT_OFFICER_SESSION);
          setActiveModule('command-center');
          setPage('workspace');
        }}
      />
    );
  }

  if (page === 'login') {
    return (
      <LoginPage
        onBackToLanding={() => setPage('landing')}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen ambient-civic-bg text-slate-900 flex">
      {/* Desktop Navy Glass Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 glass-dark text-slate-100 shrink-0 sticky top-0 h-screen"
      >
        <div className="px-6 py-5 border-b border-white/10">
          <button
            type="button"
            onClick={() => setPage('landing')}
            className="text-left group"
          >
            <div className="text-lg font-bold tracking-tight text-white whitespace-nowrap group-hover:text-blue-200 transition-colors">
              Samadhan AI
            </div>
            <div className="text-xs text-slate-400 mt-1">
              MP CM Helpline 181 Intelligence
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveModule(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600/90 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-white/10 text-xs space-y-3">
          <div className="bg-white/5 border border-white/10 rounded-lg p-3 space-y-0.5">
            <div className="font-semibold text-white truncate">{officerSession.name}</div>
            <div className="text-blue-300 text-[11px] truncate">{officerSession.role}</div>
            <div className="text-slate-400 text-[11px] truncate">{officerSession.jurisdiction}</div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/15 border border-white/10 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 glass-dark text-slate-100 h-full flex flex-col z-10">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <span className="text-base font-bold text-white">Samadhan AI</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                      isActive
                        ? 'bg-blue-600/90 text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="px-4 py-4 border-t border-white/10 space-y-2">
              <div className="text-xs text-slate-300 truncate">{officerSession.name}</div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/15 border border-white/10 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Google Maps Demo Key Quota Exceeded Warning Banner (Case A) */}
        {mapsQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-40 bg-amber-50 border-b border-amber-300 px-4 sm:px-8 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                The free demo Google Maps quota has been exceeded. To restore live map rendering, configure a billing-enabled API key.{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline text-amber-900 hover:text-amber-700"
                >
                  Learn how to resolve Maps quota limits
                </a>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMapsQuotaExceeded(false)}
              className="text-xs font-medium text-amber-900 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Frosted Glass Bar */}
        <header className="glass-surface border-b border-slate-200/70 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-500 whitespace-nowrap hidden sm:inline">
                Samadhan AI
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeModule]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={openLiveNlpIngest}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Analyze New Complaint
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activeModule === 'command-center' && (
            <CommandCenterView
              refreshToken={refreshToken}
              onNavigateToCluster={navigateToCluster}
              onNavigateToComplaints={navigateToComplaints}
              onNavigateToInterventions={navigateToInterventions}
            />
          )}

          {activeModule === 'complaints' && (
            <ComplaintExplorerView
              initialDistrict={explorerDistrict}
              departments={departments}
              districts={districts}
              categories={categories}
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
              onDataMutated={handleDataMutated}
              onNavigateToInterventions={navigateToInterventions}
            />
          )}

          {activeModule === 'interventions' && (
            <InterventionsView
              initialStatusFilter={interventionStatusFilter}
              onDataMutated={handleDataMutated}
            />
          )}
        </main>
      </div>
    </div>
  );
}
