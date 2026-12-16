import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  createUserApi,
  fetchAuditLogs,
  fetchSecurityOverviewApi,
  fetchUsers,
  revokeSessionApi,
  updateUserApi,
} from '../api';
import type {
  AuditLogEntry,
  SecurityOverviewResponse,
  UserAccount,
  UserRole,
} from '../types';

interface SecurityCenterViewProps {
  currentUserRole: UserRole;
}

const RBAC_MATRIX: Array<{
  role: UserRole;
  readData: string;
  ingestComplaints: string;
  verifyClusters: string;
  manageInterventions: string;
  manageTaxonomy: string;
  manageUsers: string;
}> = [
  { role: 'Super Administrator', readData: 'All', ingestComplaints: 'Yes', verifyClusters: 'Yes', manageInterventions: 'Yes', manageTaxonomy: 'Yes', manageUsers: 'Yes' },
  { role: 'State Administrator', readData: 'Statewide', ingestComplaints: 'Yes', verifyClusters: 'Yes', manageInterventions: 'Yes', manageTaxonomy: 'Yes', manageUsers: 'Yes' },
  { role: 'Department Administrator', readData: 'Dept Scope', ingestComplaints: 'Yes', verifyClusters: 'Yes', manageInterventions: 'Yes', manageTaxonomy: 'No', manageUsers: 'No' },
  { role: 'District Officer', readData: 'District Scope', ingestComplaints: 'Yes', verifyClusters: 'Yes', manageInterventions: 'Yes', manageTaxonomy: 'No', manageUsers: 'No' },
  { role: 'Data Analyst', readData: 'Statewide', ingestComplaints: 'Batch Import', verifyClusters: 'No', manageInterventions: 'No', manageTaxonomy: 'No', manageUsers: 'No' },
  { role: 'Auditor', readData: 'Read-Only + Audit', ingestComplaints: 'No', verifyClusters: 'No', manageInterventions: 'No', manageTaxonomy: 'No', manageUsers: 'No' },
];

export const SecurityCenterView: React.FC<SecurityCenterViewProps> = ({ currentUserRole }) => {
  const [users, setUsers] = useState<Array<Omit<UserAccount, 'passwordHash'>>>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [overview, setOverview] = useState<SecurityOverviewResponse | null>(null);
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'ALLOWED' | 'DENIED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('District Officer');
  const [departmentScope, setDepartmentScope] = useState('All Line Departments');
  const [districtScope, setDistrictScope] = useState('Bhopal');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [revokingSid, setRevokingSid] = useState<string | null>(null);

  const canReadAudit = ['Super Administrator', 'State Administrator', 'Auditor'].includes(currentUserRole);
  const canManageUsers = ['Super Administrator', 'State Administrator'].includes(currentUserRole);

  const loadGovernanceData = async () => {
    if (!canReadAudit) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [uRes, lRes, secRes] = await Promise.all([
        fetchUsers(),
        fetchAuditLogs(),
        fetchSecurityOverviewApi(),
      ]);
      setUsers(uRes.users);
      setLogs(lRes.logs);
      setOverview(secRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load security command center.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGovernanceData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserRole]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await createUserApi({
        name,
        email,
        role,
        departmentScope,
        districtScope,
        password,
      });
      setUsers((prev) => [...prev, res.user]);
      setNotice(`Provisioned ${res.user.role} account for ${res.user.email}.`);
      setNewOpen(false);
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create officer account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: Omit<UserAccount, 'passwordHash'>) => {
    setError(null);
    try {
      const res = await updateUserApi(u.id, { active: !u.active });
      setUsers((prev) => prev.map((item) => (item.id === u.id ? res.user : item)));
      setNotice(`Updated ${res.user.email} status to ${res.user.active ? 'Active' : 'Suspended'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.');
    }
  };

  const handleRevokeSession = async (sid: string, targetEmail: string) => {
    setRevokingSid(sid);
    setError(null);
    try {
      await revokeSessionApi(sid);
      setNotice(`Revoked active session ${sid} (${targetEmail}).`);
      await loadGovernanceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke session.');
    } finally {
      setRevokingSid(null);
    }
  };

  const filteredLogs = logs.filter((l) =>
    outcomeFilter === 'ALL' ? true : l.outcome === outcomeFilter,
  );

  return (
    <div className="space-y-6">
      {/* Header + RBAC Matrix */}
      <section className="navy-glass rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-300/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Security &amp; Governance Command Center
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Server-enforced 6-tier RBAC, HMAC session registry with instant revocation, failed auth telemetry, and audit logs
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-sky-100 text-sky-800 border border-sky-300">
              <KeyRound className="w-3.5 h-3.5" />
              Active Role: {currentUserRole}
            </span>
            {canReadAudit && (
              <button
                type="button"
                onClick={loadGovernanceData}
                className="neu-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 rounded-lg"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="navy-table-head border-b border-slate-300/70 font-semibold">
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-3">Read Scope</th>
                <th className="py-2.5 px-3">Ingest / Import</th>
                <th className="py-2.5 px-3">Verify Root Causes</th>
                <th className="py-2.5 px-3">Manage Interventions</th>
                <th className="py-2.5 px-3">Taxonomy</th>
                <th className="py-2.5 px-4">Users &amp; Sessions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/60">
              {RBAC_MATRIX.map((r) => (
                <tr key={r.role} className={r.role === currentUserRole ? 'bg-sky-100/75 font-semibold' : 'hover:bg-white/45'}>
                  <td className="py-2.5 px-4 text-slate-900">{r.role}</td>
                  <td className="py-2.5 px-3 text-slate-700">{r.readData}</td>
                  <td className="py-2.5 px-3 text-slate-700">{r.ingestComplaints}</td>
                  <td className="py-2.5 px-3 text-slate-700">{r.verifyClusters}</td>
                  <td className="py-2.5 px-3 text-slate-700">{r.manageInterventions}</td>
                  <td className="py-2.5 px-3 text-slate-700">{r.manageTaxonomy}</td>
                  <td className="py-2.5 px-4 text-slate-700">{r.manageUsers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 text-xs text-rose-900 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div role="status" className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {!canReadAudit ? (
        <div className="navy-glass rounded-2xl p-6 text-xs text-slate-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          Active session registry, officer roster, and security audit logs require Super Administrator, State Administrator, or Auditor privileges.
        </div>
      ) : loading ? (
        <div className="navy-glass rounded-2xl p-8 text-center text-xs text-slate-600 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
          Loading active sessions, security posture, and audit trail...
        </div>
      ) : (
        <>
          {/* Security Summary KPIs */}
          {overview && (
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="navy-glass rounded-2xl p-4">
                <div className="text-[11px] text-slate-600">Active Sessions</div>
                <div className="text-xl font-semibold font-mono text-sky-700 mt-1 tabular-nums">
                  {overview.auditSummary.activeSessionCount}
                </div>
              </div>
              <div className="navy-glass rounded-2xl p-4">
                <div className="text-[11px] text-slate-600">Failed Auth Attempts</div>
                <div className="text-xl font-semibold font-mono text-amber-700 mt-1 tabular-nums">
                  {overview.auditSummary.failedLoginCount}
                </div>
              </div>
              <div className="navy-glass rounded-2xl p-4">
                <div className="text-[11px] text-slate-600">Audit Events</div>
                <div className="text-xl font-semibold font-mono text-slate-900 mt-1 tabular-nums">
                  {overview.auditSummary.totalEvents}
                </div>
              </div>
              <div className="navy-glass rounded-2xl p-4">
                <div className="text-[11px] text-slate-600">Allowed Actions</div>
                <div className="text-xl font-semibold font-mono text-emerald-700 mt-1 tabular-nums">
                  {overview.auditSummary.allowedEvents}
                </div>
              </div>
              <div className="navy-glass rounded-2xl p-4">
                <div className="text-[11px] text-slate-600">Denied (RBAC Block)</div>
                <div className="text-xl font-semibold font-mono text-rose-700 mt-1 tabular-nums">
                  {overview.auditSummary.deniedEvents}
                </div>
              </div>
            </section>
          )}

          {/* Active Sessions & Suspicious Indicators */}
          {overview && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 navy-glass rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-300/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-sky-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Active Officer Sessions ({overview.activeSessions.length})
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500">Server-tracked Bearer tokens</span>
                </div>
                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 navy-table-head border-b border-slate-300/70">
                      <tr>
                        <th className="py-2 px-4">Session ID</th>
                        <th className="py-2 px-3">Actor &amp; Role</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-4 text-right">Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300/60">
                      {overview.activeSessions.map((s) => (
                        <tr key={s.sid} className="hover:bg-white/45">
                          <td className="py-2.5 px-4 font-mono font-semibold text-sky-700">{s.sid}</td>
                          <td className="py-2.5 px-3">
                            <div className="text-slate-900 font-medium">{s.name}</div>
                            <div className="text-[11px] text-slate-600">
                              {s.email} &middot; {s.role}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                s.revoked
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : s.isDemoSession
                                    ? 'bg-slate-200 text-slate-700 border-slate-300'
                                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              }`}
                            >
                              {s.revoked ? 'Revoked' : s.isDemoSession ? 'Demo Session' : 'Credential Auth'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {canManageUsers && !s.revoked ? (
                              <button
                                type="button"
                                disabled={revokingSid === s.sid}
                                onClick={() => handleRevokeSession(s.sid, s.email)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 rounded-md disabled:opacity-50"
                              >
                                <Trash2 className="w-3 h-3" />
                                Revoke Session
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                {s.revoked ? 'Terminated' : 'Read-only'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-5 navy-glass rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Suspicious Indicators &amp; Failed Auth Log
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Real-time anomaly indicators and failed authentication telemetry
                  </p>
                </div>

                <div className="space-y-2">
                  {overview.suspiciousIndicators.length === 0 ? (
                    <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs text-emerald-900">
                      No anomalous credential or privilege escalation spikes detected.
                    </div>
                  ) : (
                    overview.suspiciousIndicators.map((ind) => (
                      <div
                        key={ind.id}
                        className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-amber-900">
                          <span>{ind.indicator}</span>
                          <span className="font-mono text-[10px]">{ind.severity}</span>
                        </div>
                        <p className="text-slate-700 mt-1">{ind.details}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-2 border-t border-slate-300/70 space-y-1.5 max-h-40 overflow-y-auto">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Recent Failed Authentication Attempts ({overview.failedAttempts.length})
                  </div>
                  {overview.failedAttempts.length === 0 ? (
                    <p className="text-[11px] text-slate-500">Zero failed login attempts recorded.</p>
                  ) : (
                    overview.failedAttempts.slice(0, 8).map((fa) => (
                      <div
                        key={fa.id}
                        className="text-[11px] neu-well rounded-lg p-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-mono font-semibold text-rose-700 truncate">{fa.email}</span>
                        <span className="text-slate-600 shrink-0">{fa.reason}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Officer User Directory */}
          <section className="navy-glass rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Authorized Officer Accounts ({users.length})
                </h3>
              </div>
              {canManageUsers && (
                <button
                  type="button"
                  onClick={() => setNewOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Provision Officer
                </button>
              )}
            </div>

            {newOpen && (
              <form onSubmit={handleCreateUser} className="neu-well rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg" />
                <input required type="email" placeholder="Official Email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg" />
                <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg">
                  {RBAC_MATRIX.map((r) => (
                    <option key={r.role} value={r.role}>{r.role}</option>
                  ))}
                </select>
                <input required placeholder="Department Scope" value={departmentScope} onChange={(e) => setDepartmentScope(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg" />
                <input required placeholder="District Scope" value={districtScope} onChange={(e) => setDistrictScope(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg" />
                <input required type="password" minLength={6} placeholder="Initial Passcode (min 6 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg" />
                <div className="sm:col-span-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setNewOpen(false)} className="neu-btn px-3 py-1.5 text-xs text-slate-700 rounded-lg">Cancel</button>
                  <button type="submit" disabled={saving} className="px-3.5 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-sm">
                    {saving ? 'Provisioning...' : 'Create Account'}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="navy-table-head border-b border-slate-300/70 font-semibold">
                    <th className="py-2 px-3">Name &amp; Email</th>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Jurisdiction</th>
                    <th className="py-2 px-3">Status</th>
                    {canManageUsers && <th className="py-2 px-3 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/60">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-white/45">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{u.name}</div>
                        <div className="text-slate-500 font-mono text-[11px]">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{u.role}</td>
                      <td className="py-2.5 px-3 text-slate-700">{u.districtScope} &middot; {u.departmentScope}</td>
                      <td className="py-2.5 px-3">
                        <span className={u.active ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                          {u.active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      {canManageUsers && (
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            className="neu-btn px-2.5 py-1 text-[11px] font-medium text-slate-700 rounded-md"
                          >
                            {u.active ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Security & Workflow Audit Log */}
          <section className="navy-glass rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-300/70 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Security &amp; Workflow Audit Logs ({filteredLogs.length})
                </h3>
              </div>
              <div className="inline-flex items-center p-0.5 neu-well rounded-lg text-[11px]">
                {(['ALL', 'ALLOWED', 'DENIED'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOutcomeFilter(o)}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      outcomeFilter === o
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    {o === 'ALL' ? 'All' : o}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 navy-table-head border-b border-slate-300/70 font-semibold">
                  <tr>
                    <th className="py-2 px-4">Timestamp</th>
                    <th className="py-2 px-3">Actor &amp; Role</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Outcome</th>
                    <th className="py-2 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/60">
                  {filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-white/45">
                      <td className="py-2 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {new Date(l.timestamp).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-900">{l.actorEmail}</div>
                        <div className="text-[11px] text-slate-600">{l.actorRole}</div>
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-sky-700">{l.action}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`font-semibold ${
                            l.outcome === 'ALLOWED'
                              ? 'text-emerald-700'
                              : l.outcome === 'DENIED'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {l.outcome}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-slate-700">{l.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
