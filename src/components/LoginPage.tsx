import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export interface OfficerSession {
  name: string;
  role: string;
  email: string;
  jurisdiction: string;
}

interface LoginPageProps {
  onBackToLanding: () => void;
  onLoginSuccess: (session: OfficerSession) => void;
}

type RolePresetKey = 'state_admin' | 'district_collector' | 'nlp_analyst';

const ROLE_PRESETS: Record<
  RolePresetKey,
  {
    label: string;
    shortLabel: string;
    name: string;
    email: string;
    jurisdiction: string;
    clearance: string;
    description: string;
  }
> = {
  state_admin: {
    label: 'Senior State Administrator',
    shortLabel: 'State Admin',
    name: 'Dr. A. Raghuvanshi, IAS',
    email: 'ps.samadhan@mp.gov.in',
    jurisdiction: 'All 12 Monitored MP Districts',
    clearance: 'Statewide CM Helpline 181 Oversight',
    description:
      'Review cross-district anomaly surges, approve preventive engineering budgets, and audit department repeat rates.',
  },
  district_collector: {
    label: 'District Collector / Nodal Officer',
    shortLabel: 'District Officer',
    name: 'R.K. Deshmukh, Nodal Officer',
    email: 'collector.sehore@mp.gov.in',
    jurisdiction: 'Sehore District',
    clearance: 'District Field Execution & Closure Lock',
    description:
      'Investigate local water, power, and municipal clusters, assign field engineers, and verify post-action drops.',
  },
  nlp_analyst: {
    label: 'Root-Cause NLP Analyst',
    shortLabel: 'NLP Analyst',
    name: 'P. Tiwari, Lead Intelligence Analyst',
    email: 'nlp.cell@mp.gov.in',
    jurisdiction: 'Bilingual Corpus (Hindi & English)',
    clearance: 'Semantic Clustering & Root-Cause Synthesis',
    description:
      'Run cross-lingual vector searches, validate entity extractions, and synthesize root-cause reports from clusters.',
  },
};

const MP_JURISDICTIONS = [
  'All 12 Monitored MP Districts',
  'Sehore District',
  'Sagar District',
  'Indore District',
  'Satna District',
  'Bhopal District',
  'Jabalpur District',
  'Vidisha District',
  'Gwalior District',
  'Rewa District',
  'Ujjain District',
  'Dewas District',
  'Chhindwara District',
];

export const LoginPage: React.FC<LoginPageProps> = ({
  onBackToLanding,
  onLoginSuccess,
}) => {
  const [selectedRole, setSelectedRole] = useState<RolePresetKey>('state_admin');
  const [email, setEmail] = useState(ROLE_PRESETS.state_admin.email);
  const [password, setPassword] = useState('Samadhan@MP181');
  const [jurisdiction, setJurisdiction] = useState(ROLE_PRESETS.state_admin.jurisdiction);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const activePreset = ROLE_PRESETS[selectedRole];

  const handleRoleChange = (roleKey: RolePresetKey) => {
    setSelectedRole(roleKey);
    const preset = ROLE_PRESETS[roleKey];
    setEmail(preset.email);
    setJurisdiction(preset.jurisdiction);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid official government email address.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setVerifying(true);
    setTimeout(() => {
      onLoginSuccess({
        name: activePreset.name,
        role: activePreset.label,
        email: email.trim(),
        jurisdiction,
      });
    }, 280);
  };

  const handleInstantDemo = () => {
    setVerifying(true);
    setTimeout(() => {
      onLoginSuccess({
        name: activePreset.name,
        role: activePreset.label,
        email: activePreset.email,
        jurisdiction,
      });
    }, 180);
  };

  return (
    <div className="min-h-screen ambient-civic-bg text-slate-900 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="px-6 py-4 flex items-center justify-between max-w-[1200px] w-full mx-auto">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Samadhan AI Overview
        </button>
        <div className="text-sm font-bold text-slate-900">Samadhan AI</div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-8">
        <div className="max-w-[1040px] w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Atmospheric Glass Info Panel */}
          <div className="lg:col-span-5 glass-dark text-slate-100 rounded-2xl p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-300">
                <ShieldCheck className="w-4 h-4" />
                Authorized Administrative Access
              </div>

              <h1 className="text-2xl font-bold text-white leading-snug">
                Samadhan AI Officer Intelligence Portal
              </h1>

              <p className="text-xs text-slate-300 leading-relaxed">
                Select your administrative tier to preview role-tailored oversight across Madhya
                Pradesh CM Helpline 181 grievances, Google Maps hotspots, and preventive actions.
              </p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-2.5">
              <div className="text-[11px] text-blue-300 font-medium">
                Active Role Preview &middot; {activePreset.shortLabel}
              </div>
              <div className="text-sm font-semibold text-white">{activePreset.name}</div>
              <div className="text-xs text-slate-300 leading-relaxed">
                {activePreset.description}
              </div>
              <div className="pt-2 border-t border-white/10 text-[11px] text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{activePreset.clearance}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400">
              PII-protected analytical environment &middot; Citizen identifiers automatically masked
            </div>
          </div>

          {/* Right Frosted Glass Interactive Login Card */}
          <div className="lg:col-span-7 glass-surface rounded-2xl p-7 sm:p-8 flex flex-col justify-center space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign In to Command Center</h2>
              <p className="text-xs text-slate-500 mt-1">
                Choose a Madhya Pradesh administrative role or sign in with official credentials
              </p>
            </div>

            {/* Interactive Role Switcher Tabs */}
            <div>
              <div className="text-xs font-medium text-slate-600 mb-2">Administrative Role</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-200/70 rounded-lg">
                {(Object.keys(ROLE_PRESETS) as RolePresetKey[]).map((key) => {
                  const active = selectedRole === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleRoleChange(key)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ROLE_PRESETS[key].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Official Email / Officer ID
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@mp.gov.in"
                  className="w-full px-3.5 py-2.5 text-sm bg-white/85 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Access Passcode
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white/85 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-jurisdiction"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Jurisdiction Scope
                  </label>
                  <select
                    id="login-jurisdiction"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white/85 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {MP_JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Keep administrative session active
                </label>
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Lock className="w-3.5 h-3.5" />
                  Role-Verified Access
                </span>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="submit"
                  disabled={verifying}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {verifying ? 'Verifying Credentials...' : 'Sign In to Samadhan AI'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleInstantDemo}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <UserCheck className="w-4 h-4 text-blue-700" />
                  1-Click Demo Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
