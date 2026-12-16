import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Play,
  Plus,
  ShieldAlert,
  Workflow,
} from 'lucide-react';
import {
  createWorkflowApi,
  fetchWorkflowsApi,
  runWorkflowTestApi,
  updateWorkflowApi,
} from '../api';
import type {
  SeverityLevel,
  UserRole,
  WorkflowExecutionLog,
  WorkflowRule,
} from '../types';

interface WorkflowBuilderViewProps {
  districts: string[];
  departments: string[];
  categories: string[];
  canManage: boolean;
}

export const WorkflowBuilderView: React.FC<WorkflowBuilderViewProps> = ({
  districts,
  departments,
  categories,
  canManage,
}) => {
  const [workflows, setWorkflows] = useState<WorkflowRule[]>([]);
  const [executions, setExecutions] = useState<WorkflowExecutionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [condDist, setCondDist] = useState('All');
  const [condDept, setCondDept] = useState('All');
  const [condCat, setCondCat] = useState('All');
  const [minRepeat, setMinRepeat] = useState(3);
  const [minSeverity, setMinSeverity] = useState<SeverityLevel>('High');
  const [assignRole, setAssignRole] = useState<UserRole>('Department Administrator');
  const [slaHours, setSlaHours] = useState(24);
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [creating, setCreating] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWorkflowsApi();
      setWorkflows(res.workflows);
      setExecutions(res.executions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workflows.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setCreating(true);
    setError(null);
    try {
      const res = await createWorkflowApi({
        name: name.trim(),
        description: description.trim(),
        enabled: true,
        condition: {
          district: condDist,
          department: condDept,
          category: condCat,
          minRepeatCount: minRepeat,
          minSeverity,
        },
        action: {
          alertSeverity: minSeverity,
          assignToRole: assignRole,
          escalationDeadlineHours: slaHours,
          requiresOfficerApproval: requiresApproval,
          notifyChannels: ['Command Center Alert', 'Department Inbox'],
        },
      });
      setWorkflows((prev) => [res.workflow, ...prev]);
      setFormOpen(false);
      setName('');
      setDescription('');
      setNotice(`Workflow rule "${res.workflow.name}" created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workflow rule.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (wf: WorkflowRule) => {
    if (!canManage) return;
    setError(null);
    try {
      const res = await updateWorkflowApi(wf.id, { enabled: !wf.enabled });
      setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? res.workflow : w)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle workflow.');
    }
  };

  const handleTestRun = async (wf: WorkflowRule) => {
    if (!canManage) return;
    setRunningId(wf.id);
    setError(null);
    try {
      const res = await runWorkflowTestApi(wf.id);
      setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? res.workflow : w)));
      setExecutions((prev) => [res.executionLog, ...prev]);
      setNotice(
        `Test Run executed for "${wf.name}": ${res.matchedCount} matching complaints detected (${res.executionLog.approvalStatus}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow test run failed.');
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 mb-1">
              <Workflow className="w-4 h-4" />
              Rule-Based Governance Automation
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Automated Escalation Workflow Builder
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Define condition-to-escalation rules with officer approval gates, SLA timers, and dry-run simulation over live grievance records
            </p>
          </div>
          {canManage ? (
            <button
              type="button"
              onClick={() => setFormOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              New Escalation Rule
            </button>
          ) : (
            <span className="text-xs text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-lg">
              Read-only role active
            </span>
          )}
        </div>

        {formOpen && (
          <form onSubmit={handleCreate} className="neu-well rounded-xl p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-900">Create Automated Escalation Rule</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                minLength={3}
                placeholder="Rule Name (e.g. Critical Water Repeat Escalation)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3 py-1.5 text-xs navy-input rounded-lg"
              />
              <input
                required
                minLength={5}
                placeholder="Rule Purpose / SLA Rationale"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="px-3 py-1.5 text-xs navy-input rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <select value={condDist} onChange={(e) => setCondDist(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg">
                <option value="All">Any District</option>
                {districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={condDept} onChange={(e) => setCondDept(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg">
                <option value="All">Any Department</option>
                {departments.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={condCat} onChange={(e) => setCondCat(e.target.value)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg">
                <option value="All">Any Category</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={minSeverity} onChange={(e) => setMinSeverity(e.target.value as SeverityLevel)} className="px-2.5 py-1.5 text-xs navy-input rounded-lg">
                <option value="Critical">Severity: Critical</option>
                <option value="High">Severity: High+</option>
                <option value="Medium">Severity: Medium+</option>
                <option value="Low">Severity: Any</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div>
                <label htmlFor="wf-minrep" className="block text-[10px] font-medium text-slate-600 mb-1">Min Repeat Count</label>
                <input id="wf-minrep" type="number" min={1} max={20} value={minRepeat} onChange={(e) => setMinRepeat(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs navy-input rounded-lg" />
              </div>
              <div>
                <label htmlFor="wf-role" className="block text-[10px] font-medium text-slate-600 mb-1">Escalate To Role</label>
                <select id="wf-role" value={assignRole} onChange={(e) => setAssignRole(e.target.value as UserRole)} className="w-full px-2.5 py-1.5 text-xs navy-input rounded-lg">
                  <option value="Department Administrator">Department Administrator</option>
                  <option value="State Administrator">State Administrator</option>
                  <option value="District Officer">District Officer</option>
                  <option value="Super Administrator">Super Administrator</option>
                </select>
              </div>
              <div>
                <label htmlFor="wf-sla" className="block text-[10px] font-medium text-slate-600 mb-1">SLA Deadline (Hours)</label>
                <input id="wf-sla" type="number" min={1} max={168} value={slaHours} onChange={(e) => setSlaHours(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs navy-input rounded-lg" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(e) => setRequiresApproval(e.target.checked)}
                  className="rounded border-slate-400 accent-sky-600"
                />
                Require human officer approval gate before auto-dispatch
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setFormOpen(false)} className="neu-btn px-3 py-1.5 text-xs text-slate-700 rounded-lg">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-sm">
                  {creating ? 'Creating...' : 'Save Rule'}
                </button>
              </div>
            </div>
          </form>
        )}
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

      {/* Rules List */}
      <section className="space-y-3">
        {loading ? (
          <div className="navy-glass rounded-2xl p-8 text-center text-xs text-slate-600 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
            Loading escalation workflows...
          </div>
        ) : (
          workflows.map((wf) => (
            <article key={wf.id} className="navy-glass rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-sky-700">{wf.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        wf.enabled
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-slate-200 text-slate-700 border-slate-300'
                      }`}
                    >
                      {wf.enabled ? 'Active' : 'Paused'}
                    </span>
                    <span className="text-slate-600 tabular-nums">Triggered {wf.triggerCount}x</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">{wf.name}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{wf.description}</p>
                </div>

                {canManage && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(wf)}
                      className="neu-btn px-3 py-1.5 text-xs font-medium text-slate-700 rounded-lg"
                    >
                      {wf.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={runningId === wf.id}
                      onClick={() => handleTestRun(wf)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 shadow-sm disabled:opacity-50"
                    >
                      {runningId === wf.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      Test Run
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs neu-well rounded-xl p-3">
                <div>
                  <span className="text-slate-600 font-semibold">WHEN: </span>
                  <span className="text-slate-800">
                    District={wf.condition.district} &middot; Dept={wf.condition.department} &middot;
                    Repeat &ge; {wf.condition.minRepeatCount} &middot; Severity &ge; {wf.condition.minSeverity}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 font-semibold">THEN: </span>
                  <span className="text-sky-800 font-medium">
                    Assign {wf.action.assignToRole} ({wf.action.escalationDeadlineHours}h SLA) &middot;{' '}
                    {wf.action.requiresOfficerApproval ? 'Officer Approval Gate ON' : 'Auto-Dispatch'}
                  </span>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Execution History */}
      <section className="navy-glass rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-300/70">
          <h3 className="text-sm font-semibold text-slate-900">
            Workflow Execution &amp; Test Run History ({executions.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="navy-table-head border-b border-slate-300/70 font-semibold">
                <th className="py-2.5 px-4">Rule</th>
                <th className="py-2.5 px-3">Matched Ref</th>
                <th className="py-2.5 px-3">District</th>
                <th className="py-2.5 px-3">Assigned Role</th>
                <th className="py-2.5 px-3">SLA</th>
                <th className="py-2.5 px-4">Approval Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/60">
              {executions.map((ex) => (
                <tr key={ex.id} className="hover:bg-white/45">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{ex.ruleName}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-sky-700">{ex.matchedComplaintRef}</td>
                  <td className="py-2.5 px-3 text-slate-800">{ex.district}</td>
                  <td className="py-2.5 px-3 text-slate-700">{ex.assignedRole}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{ex.escalationDeadlineHours}h</td>
                  <td className="py-2.5 px-4 font-semibold text-amber-800">{ex.approvalStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
