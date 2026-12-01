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
import {
  createDemoSession,
  loginWithCredentials,
  setAuthToken,
} from '../api';
import type { UserAccount, UserRole } from '../types';

export type OfficerSession = Omit<UserAccount, 'passwordHash'>;

interface LoginPageProps {
  onBackToLanding: () => void;
  onLoginSuccess: (session: OfficerSession) => void;
}

const ROLE_PRESETS: Array<{
  role: UserRole;
  shortLabel: string;
  name: string;
  email: string;
  jurisdiction: string;
  clearance: string;
  description: string;
}> = [
  {
    role: 'State Administrator',
    shortLabel: 'State Admin',
    name: 'Dr. A. Raghuvanshi, IAS',
    email: 'ps.samadhan@mp.gov.in',
    jurisdiction: 'All 12 Monitored MP Districts',
    clearance: 'Full Statewide Oversight, Approvals & Audit',
    description:
      'Review cross-district anomaly surges, verify root-cause hypotheses, approve preventive plans, and audit departments.',
  },
  {
    role: 'District Officer',
    shortLabel: 'District Officer',
    name: 'R.K. Deshmukh, Nodal Officer',
    email: 'collector.sehore@mp.gov.in',
    jurisdiction: 'Sehore',
    clearance: 'District Verification & Intervention Execution',
    description:
      'Investigate local water, power, and municipal clusters, log field inspections, and measure post-action drops.',
  },
  {
    role: 'Data Analyst',
    shortLabel: 'Data Analyst',
    name: 'P. Tiwari, Lead Intelligence Analyst',
    email: 'nlp.cell@mp.gov.in',
    jurisdiction: 'All 12 Monitored MP Districts',
    clearance: 'Multilingual NLP, Ingestion & Clustering',
    description:
      'Run cross-lingual vector searches, batch-import grievance datasets, and synthesize root-cause evidence.',
  },
  {
    role: 'Department Administrator',
    shortLabel: 'Dept Admin',
    name: 'S.P. Verma, Chief Engineer',
    email: 'dept.energy@mp.gov.in',
    jurisdiction: 'All 12 Monitored MP Districts',
    clearance: 'Department Taxonomy & Action Plans',
    description:
      'Manage service taxonomy, review department-wide resolution quality, and coordinate nodal engineering teams.',
  },
  {
    role: 'Super Administrator',
    shortLabel: 'Super Admin',
    name: 'V. Kulkarni, System Root',
    email: 'superadmin.samadhan@mp.gov.in',
    jurisdiction: 'All 12 Monitored MP Districts',
    clearance: 'Unrestricted RBAC, Users & Security Governance',
    description:
      'Provision officer roles, inspect immutable security audit logs, and manage system configuration.',
  },
  {
    role: 'Auditor',
    shortLabel: 'Auditor (Read-Only)',
    name: 'M. Shrivastava, CAG Audit Desk',
    email: 'auditor.mp181@mp.gov.in',
    jurisdiction: 'All 12 Monitored MP Districts',
    clearance: 'Read-Only Compliance & Audit Trail Access',
    description:
      'Inspect analytics, audit logs, and CSV exports; all write mutations are blocked by backend RBAC.',
  },
];

const MP_JURISDICTIONS = [
  'All 12 Monitored MP Districts',
  'Sehore',
  'Sagar',
  'Indore',
  'Satna',
  'Bhopal',
  'Jabalpur',
  'Vidisha',
  'Gwalior',
  'Rewa',
  'Ujjain',
  'Dewas',
  'Chhindwara',
];

export const LoginPage: React.FC<LoginPageProps> = ({
  onBackToLanding,
  onLoginSuccess,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('State Administrator');
  const [email, setEmail] = useState('ps.samadhan@mp.gov.in');
  const [password, setPassword] = useState('');
  const [jurisdiction, setJurisdiction] = useState('All 12 Monitored MP Districts');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const activePreset =
    ROLE_PRESETS.find((r) => r.role === selectedRole) || ROLE_PRESETS[0];

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    const preset = ROLE_PRESETS.find((r) => r.role === role);
    if (preset) {
      setEmail(preset.email);
      setJurisdiction(preset.jurisdiction);
    }
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid official government email address.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Passcode must be at least 6 characters (first sign-in sets your scrypt passcode, or use 1-Click Role Entry).');
      return;
    }

    setVerifying(true);
    try {
      const session = await loginWithCredentials({
        email: email.trim(),
        password: password.trim(),
        districtScope: jurisdiction,
      });
      setAuthToken(session.token);
      onLoginSuccess(session.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleInstantDemo = async () => {
    setError(null);
    setVerifying(true);
    try {
      const session = await createDemoSession(selectedRole, jurisdiction);
      setAuthToken(session.token);
      onLoginSuccess(session.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize demo session.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen ambient-civic-bg text-slate-900 flex flex-col">
      <header className="px-6 py-4 flex items-center justify-between max-w-[1200px] w-full mx-auto">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Samadhan AI Overview
        </button>
        <div className="text-sm font-bold text-indigo-950">Samadhan AI</div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-6">
        <div className="max-w-[1080px] w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Crystal Dark Glass Info Panel */}
          <div className="lg:col-span-5 glass-dark text-slate-100 rounded-2xl p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-indigo-300">
                <ShieldCheck className="w-4 h-4" />
                Server-Verified RBAC Portal
              </div>

              <h1 className="text-2xl font-bold text-white leading-snug">
                Samadhan AI Officer Intelligence Portal
              </h1>

              <p className="text-xs text-slate-300 leading-relaxed">
                Select one of the 6 role-based access tiers to test server-enforced permissions
                across Madhya Pradesh grievance intelligence, root-cause verification, and
                preventive interventions.
              </p>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-xl p-4 space-y-2.5">
              <div className="text-[11px] text-indigo-200 font-medium">
                Selected Role &middot; {activePreset.role}
              </div>
              <div className="text-sm font-semibold text-white">{activePreset.name}</div>
              <div className="text-xs text-slate-200 leading-relaxed">
                {activePreset.description}
              </div>
              <div className="pt-2 border-t border-white/15 text-[11px] text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{activePreset.clearance}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-300">
              Bearer session held in memory only · PII automatically masked on ingestion
            </div>
          </div>

          {/* Right Crystal Glass Interactive Login Card */}
          <div className="lg:col-span-7 glass-surface rounded-2xl p-7 sm:p-8 flex flex-col justify-center space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign In to Command Center</h2>
              <p className="text-xs text-slate-600 mt-1">
                Preview any administrative role immediately or sign in with a custom scrypt-hashed passcode
              </p>
            </div>

            {/* 6-Role RBAC Selector */}
            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Select RBAC Role (6 Enforcement Tiers)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1.5 bg-indigo-100/70 rounded-xl">
                {ROLE_PRESETS.map((preset) => {
                  const active = selectedRole === preset.role;
                  return (
                    <button
                      key={preset.role}
                      type="button"
                      onClick={() => handleRoleChange(preset.role)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-white text-indigo-950 shadow-sm font-semibold'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                      }`}
                    >
                      {preset.shortLabel}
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white/90 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Access Passcode (Optional for Demo Entry)
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Set or enter passcode"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white/90 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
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
                    className="w-full px-3 py-2.5 text-sm bg-white/90 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    {MP_JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-700" />
                  Server-signed HMAC Bearer session
                </span>
                <span>scrypt salted credential hash</span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleInstantDemo}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-indigo-700 text-white rounded-xl hover:bg-indigo-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <UserCheck className="w-4 h-4" />
                  {verifying ? 'Issuing Session...' : `Enter as ${activePreset.shortLabel}`}
                </button>

                <button
                  type="submit"
                  disabled={verifying}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  Sign In with Passcode
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
