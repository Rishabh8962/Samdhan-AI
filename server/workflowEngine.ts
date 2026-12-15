import type {
  ComplaintRecord,
  SeverityLevel,
  WorkflowExecutionLog,
  WorkflowRule,
} from '../src/types';

const SEVERITY_RANK: Record<SeverityLevel, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4,
};

export function doesComplaintMatchRule(complaint: ComplaintRecord, rule: WorkflowRule): boolean {
  if (!rule.enabled) return false;
  if (rule.condition.district !== 'All' && complaint.district !== rule.condition.district) {
    return false;
  }
  if (rule.condition.department !== 'All' && complaint.department !== rule.condition.department) {
    return false;
  }
  if (rule.condition.category !== 'All' && complaint.category !== rule.condition.category) {
    return false;
  }
  if (complaint.repeatCount < rule.condition.minRepeatCount) {
    return false;
  }
  if (SEVERITY_RANK[complaint.severity] < SEVERITY_RANK[rule.condition.minSeverity]) {
    return false;
  }
  return true;
}

export function evaluateWorkflowsForComplaint(
  complaint: ComplaintRecord,
  rules: WorkflowRule[],
  actorEmail = 'system-workflow-engine',
): WorkflowExecutionLog[] {
  const logs: WorkflowExecutionLog[] = [];
  const nowIso = new Date().toISOString();

  for (const rule of rules) {
    if (doesComplaintMatchRule(complaint, rule)) {
      rule.triggerCount += 1;
      rule.lastTriggeredAt = nowIso;
      logs.push({
        id: `WFX-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ruleId: rule.id,
        ruleName: rule.name,
        triggeredAt: nowIso,
        matchedComplaintRef: complaint.helplineRef,
        district: complaint.district,
        assignedRole: rule.action.assignToRole,
        escalationDeadlineHours: rule.action.escalationDeadlineHours,
        approvalStatus: rule.action.requiresOfficerApproval ? 'Awaiting Approval' : 'Auto-Dispatched',
        actorEmail,
      });
    }
  }

  return logs;
}

export function simulateRuleAgainstCorpus(
  rule: WorkflowRule,
  complaints: ComplaintRecord[],
  actorEmail: string,
): { matchedCount: number; executionLog: WorkflowExecutionLog } {
  const matches = complaints.filter((c) => doesComplaintMatchRule(c, { ...rule, enabled: true }));
  const sample = matches[0] || complaints[0];
  const nowIso = new Date().toISOString();
  rule.triggerCount += 1;
  rule.lastTriggeredAt = nowIso;

  return {
    matchedCount: matches.length,
    executionLog: {
      id: `WFX-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ruleId: rule.id,
      ruleName: rule.name,
      triggeredAt: nowIso,
      matchedComplaintRef: sample ? sample.helplineRef : 'CORPUS-SCAN',
      district: sample ? sample.district : rule.condition.district,
      assignedRole: rule.action.assignToRole,
      escalationDeadlineHours: rule.action.escalationDeadlineHours,
      approvalStatus: 'Simulated Test Run',
      actorEmail,
    },
  };
}
