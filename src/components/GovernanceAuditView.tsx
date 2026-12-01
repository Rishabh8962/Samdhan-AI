import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { createUserApi, fetchAuditLogs, fetchUsers, updateUserApi } from '../api';
import type { AuditLogEntry, UserAccount, UserRole } from '../types';

interface GovernanceAuditViewProps {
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

export const GovernanceAuditView: React.FC<GovernanceAuditViewProps> = ({ currentUserRole }) => {
  const [users, setUsers] = useState<Array<Omit<UserAccount, 'passwordHash'>>>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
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
      const [uRes, lRes] = await Promise.all([fetchUsers(), fetchAuditLogs()]);
      setUsers(uRes.users);
      setLogs(lRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load governance logs.');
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
      setNotice(`Updated ${res.user.email} active status to ${res.user.active ? 'Active' : 'Suspended'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.');
    }
  };

  return (
    <div className="space-y-6">
      {/* RBAC Matrix */}
      <section className="glass-surface rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Role-Based Access Control (RBAC) &amp; Security Audit
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Server-enforced permissions using signed Bearer tokens and salted scrypt credential hashing
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
            <KeyRound className="w-3.5 h-3.5" />
            Active Role: {currentUserRole}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-3">Read Scope</th>
                <th className="py-2.5 px-3">Ingest / Import</th>
                <th className="py-2.5 px-3">Verify Root Causes</th>
                <th className="py-2.5 px-3">Manage Interventions</th>
                <th className="py-2.5 px-3">Taxonomy</th>
                <th className="py-2.5 px-4">Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RBAC_MATRIX.map((r) => (
                <tr key={r.role} className={r.role === currentUserRole ? 'bg-indigo-50/50 font-semibold' : ''}>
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
        <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3.5 text-xs text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div role="status" className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{notice}</span>
        </div>
      )}

      {!canReadAudit ? (
        <div className="glass-surface rounded-xl p-6 text-xs text-slate-700 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
          Officer roster and security audit logs require Super Administrator, State Administrator, or Auditor privileges.
        </div>
      ) : loading ? (
        <div className="glass-surface rounded-xl p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-700" />
          Loading officer accounts &amp; security audit trail...
        </div>
      ) : (
        <>
          {/* Officer User Directory */}
          <section className="glass-surface rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Authorized Officer Accounts ({users.length})
                </h3>
              </div>
              {canManageUsers && (
                <button
                  type="button"
                  onClick={() => setNewOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-700 text-white rounded-lg hover:bg-indigo-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Provision Officer
                </button>
              )}
            </div>

            {newOpen && (
              <form onSubmit={handleCreateUser} className="bg-white/75 border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
                <input required type="email" placeholder="Official Email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
                <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded">
                  {RBAC_MATRIX.map((r) => (
                    <option key={r.role} value={r.role}>{r.role}</option>
                  ))}
                </select>
                <input required placeholder="Department Scope" value={departmentScope} onChange={(e) => setDepartmentScope(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
                <input required placeholder="District Scope" value={districtScope} onChange={(e) => setDistrictScope(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
                <input required type="password" minLength={6} placeholder="Initial Passcode (min 6 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
                <div className="sm:col-span-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setNewOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded">Cancel</button>
                  <button type="submit" disabled={saving} className="px-3.5 py-1.5 text-xs font-medium bg-indigo-700 text-white rounded hover:bg-indigo-800">
                    {saving ? 'Provisioning...' : 'Create Account'}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2 px-3">Name &amp; Email</th>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Jurisdiction</th>
                    <th className="py-2 px-3">Status</th>
                    {canManageUsers && <th className="py-2 px-3 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{u.name}</div>
                        <div className="text-slate-500 font-mono text-[11px]">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-3">{u.role}</td>
                      <td className="py-2.5 px-3 text-slate-600">{u.districtScope} &middot; {u.departmentScope}</td>
                      <td className="py-2.5 px-3">
                        <span className={u.active ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                          {u.active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      {canManageUsers && (
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            className="px-2.5 py-1 text-[11px] border border-slate-300 rounded hover:bg-slate-100"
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
          <section className="glass-surface rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Security &amp; Workflow Audit Logs ({logs.length})
              </h3>
            </div>
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2 px-4">Timestamp</th>
                    <th className="py-2 px-3">Actor &amp; Role</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Outcome</th>
                    <th className="py-2 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(l.timestamp).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-800">{l.actorEmail}</div>
                        <div className="text-[11px] text-slate-500">{l.actorRole}</div>
                      </td>
                      <td className="py-2 px-3 font-mono text-indigo-700">{l.action}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`font-semibold ${
                            l.outcome === 'ALLOWED'
                              ? 'text-emerald-700'
                              : l.outcome === 'DENIED'
                                ? 'text-red-700'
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
