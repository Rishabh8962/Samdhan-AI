import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeResolutionQualityBatch,
  assessResolutionQuality,
  buildDashboardAggregation,
  calculateRepeatMetrics,
  complaintsToCsv,
  computeZScore,
  cosineSimilarity,
  extractSemanticConceptTags,
  filterComplaints,
  findSimilarComplaints,
  maskPII,
  parseCsvRows,
} from './intelligenceEngine';
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth';
import { analyzeComplaintLocally } from './nlpFallback';
import type {
  ComplaintRecord,
  GrievanceCluster,
  PreventiveIntervention,
} from '../src/types';

function makeComplaint(overrides: Partial<ComplaintRecord> = {}): ComplaintRecord {
  return {
    id: 'CMP-1',
    helplineRef: 'CM181-2026-10001',
    registeredAt: '2026-11-28T10:00:00Z',
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    villageOrLocality: 'Kheri',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    service: 'Rural Piped Water',
    language: 'hi',
    originalText: 'गांव में पिछले पांच दिनों से पानी नहीं आ रहा है।',
    normalizedText: 'गांव में पिछले पांच दिनों से पानी नहीं आ रहा है।',
    translatedText: 'There is no drinking water supply in our village for the past five days.',
    aiSummary: 'Rural piped water supply outage lasting 5 days in Kheri, Sehore.',
    entities: {
      infrastructureAsset: 'Overhead tank & borewell motor',
      problemType: 'Water Supply Disruption',
      locationDetail: 'Kheri village, Ichhawar block, Sehore',
      recurringSignal: true,
      mentionedDates: ['past 5 days'],
    },
    status: 'Reopened',
    isRepeat: true,
    repeatCount: 4,
    clusterId: 'CL-001',
    maskedCitizenPhone: '***-***-4821',
    citizenHash: 'hash-1',
    severity: 'Critical',
    semanticConceptTags: ['water'],
    embedding: [0.9, 0.1, 0.0, 0.2],
    ...overrides,
  };
}

test('maskPII redacts mobile numbers, Aadhaar numbers, and emails', () => {
  const raw = 'Call 9876543210 or +91 9123456789, Aadhaar 4512 8899 1234, email citizen.mp@example.in';
  const masked = maskPII(raw);
  assert.equal(masked.includes('9876543210'), false);
  assert.equal(masked.includes('9123456789'), false);
  assert.equal(masked.includes('4512 8899 1234'), false);
  assert.equal(masked.includes('citizen.mp@example.in'), false);
  assert.equal(masked.includes('***-***-3210'), true);
  assert.equal(masked.includes('XXXX-XXXX-1234'), true);
  assert.equal(masked.includes('[REDACTED_EMAIL]'), true);
});

test('cosineSimilarity computes accurate vector similarity', () => {
  assert.ok(Math.abs(cosineSimilarity([1, 0, 0], [1, 0, 0]) - 1) < 1e-6);
  assert.ok(Math.abs(cosineSimilarity([1, 0, 0], [0, 1, 0]) - 0) < 1e-6);
  assert.equal(cosineSimilarity([1, 2], [1]), 0);
});

test('bilingual concept extraction matches Hindi and English water complaints', () => {
  const hiTags = extractSemanticConceptTags('गांव में पिछले पांच दिनों से पानी नहीं आ रहा है।');
  const enTags = extractSemanticConceptTags('There is no drinking water supply in our village.');
  assert.deepEqual(hiTags, ['water']);
  assert.deepEqual(enTags, ['water']);
});

test('findSimilarComplaints links Hindi and English water complaints with explainable metadata', () => {
  const hindi = makeComplaint();
  const english = makeComplaint({
    id: 'CMP-2',
    language: 'en',
    originalText: 'There is no drinking water supply in our village.',
    translatedText: 'हमारे गांव में पीने के पानी की आपूर्ति नहीं हो रही है।',
    embedding: [0.88, 0.12, 0.0, 0.22],
  });
  const electricity = makeComplaint({
    id: 'CMP-3',
    department: 'Energy (MPMKVVCL)',
    category: 'Electricity & Transformer',
    originalText: 'गांव का ट्रांसफार्मर जल गया है।',
    translatedText: 'Village transformer has burned out.',
    semanticConceptTags: ['electricity'],
    embedding: [0.05, 0.95, 0.1, 0.0],
  });

  const matches = findSimilarComplaints(
    hindi.embedding,
    hindi.originalText,
    hindi.semanticConceptTags,
    [hindi, english, electricity],
    hindi.id,
    5,
    { district: hindi.district, registeredAt: hindi.registeredAt, service: hindi.service },
  );

  assert.equal(matches.length, 1);
  assert.equal(matches[0].complaint.id, 'CMP-2');
  assert.ok(matches[0].similarityPct >= 75);
  assert.ok(matches[0].locationRelationship);
  assert.ok(matches[0].serviceRelationship);
});

test('computeZScore detects complaint surge anomalies accurately', () => {
  const zNormal = computeZScore(2, [2, 2, 3, 1, 2, 2]);
  const zSpike = computeZScore(10, [2, 2, 3, 1, 2, 2]);
  assert.ok(zNormal < 0.5);
  assert.ok(zSpike > 3.0);
});

test('calculateRepeatMetrics and filterComplaints support sorting and exact counts', () => {
  const c1 = makeComplaint({ id: '1', district: 'Sehore', isRepeat: true, status: 'Reopened', repeatCount: 5 });
  const c2 = makeComplaint({
    id: '2',
    district: 'Indore',
    isRepeat: false,
    status: 'Resolved',
    repeatCount: 1,
    department: 'Urban Development',
    semanticConceptTags: ['roads'],
  });
  const metrics = calculateRepeatMetrics([c1, c2]);
  assert.equal(metrics.total, 2);
  assert.equal(metrics.repeatCount, 1);
  assert.equal(metrics.repeatPercentage, 50);

  const filtered = filterComplaints([c1, c2], { district: 'Sehore', repeatOnly: true });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, '1');

  const sorted = filterComplaints([c2, c1], { sortBy: 'repeat_desc' });
  assert.equal(sorted[0].id, '1');
});

test('assessResolutionQuality flags reopened closures without evidence as Potentially Ineffective', () => {
  const weakClosure = makeComplaint({
    id: 'CMP-WEAK',
    status: 'Reopened',
    closedAt: '2026-11-18T10:00:00Z',
    resolutionDescription: 'Closed on phone by field operator.',
    inspectionEvidenceAttached: false,
    reopeningHistory: [
      {
        date: '2026-11-21T09:00:00Z',
        reason: 'Water stopped again within 3 days.',
        previousClosureNote: 'Closed on phone',
      },
    ],
  });
  const subsequent = makeComplaint({
    id: 'CMP-SUB',
    status: 'Open',
    registeredAt: '2026-11-22T10:00:00Z',
  });

  const assessment = assessResolutionQuality(weakClosure, [weakClosure, subsequent]);
  assert.equal(assessment.flag, 'Potentially Ineffective');
  assert.ok(assessment.score < 60);
  assert.equal(assessment.reopenCount, 1);
  assert.ok(assessment.factors.length >= 2);

  const batch = analyzeResolutionQualityBatch([weakClosure, subsequent], {});
  assert.equal(batch.summary.potentiallyIneffectiveCount, 1);
});

test('parseCsvRows and complaintsToCsv preserve quoted commas and redact citizen PII', () => {
  const csvInput = `helplineRef,district,description\nCM181-99,Bhopal,"No water, low pressure for 4 days"`;
  const parsed = parseCsvRows(csvInput);
  assert.deepEqual(parsed.headers, ['helplineRef', 'district', 'description']);
  assert.equal(parsed.rows[0][2], 'No water, low pressure for 4 days');

  const csvOut = complaintsToCsv([makeComplaint()]);
  assert.ok(csvOut.includes('CM181-2026-10001'));
  assert.equal(csvOut.includes('9876543210'), false);
});

test('auth scrypt hashing and HMAC Bearer token signing verify validly and reject tampering', () => {
  const hash = hashPassword('Samadhan2026!');
  assert.equal(verifyPassword('Samadhan2026!', hash), true);
  assert.equal(verifyPassword('WrongPass!', hash), false);

  const { token } = signSessionToken({
    id: 'USR-01',
    name: 'Test Admin',
    email: 'admin@mp.gov.in',
    role: 'State Administrator',
    departmentScope: 'All',
    districtScope: 'All',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
  });
  const verified = verifySessionToken(token);
  assert.equal(verified?.role, 'State Administrator');
  assert.equal(verifySessionToken(`${token}tampered`), null);
});

test('analyzeComplaintLocally classifies Hindi, English, and Hinglish accurately', () => {
  const hi = analyzeComplaintLocally('इंदौर के वार्ड 14 में सड़क पर बहुत गड्ढे हैं और पानी भरा है।');
  assert.equal(hi.language, 'hi');
  assert.equal(hi.district, 'Indore');

  const hinglish = analyzeComplaintLocally('Bhopal Kolar mein 4 din se narmada pipe line band hai.');
  assert.equal(hinglish.language, 'hi-en');
  assert.equal(hinglish.district, 'Bhopal');
});

test('buildDashboardAggregation calculates KPIs and intervention statuses from records', () => {
  const c1 = makeComplaint({ id: '1', isRepeat: true });
  const c2 = makeComplaint({ id: '2', isRepeat: false, status: 'Open' });
  const cluster: GrievanceCluster = {
    id: 'CL-001',
    title: 'Sehore Water Supply Failure',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    complaintCount: 2,
    repeatComplaintCount: 1,
    repeatRate: 50,
    anomalyZScore: 2.4,
    isAnomaly: true,
    severity: 'Critical',
    status: 'Active Hotspot',
    rootCauseSummary: 'Submersible pump voltage burnout.',
    rootCauseEvidence: ['Multiple complaints'],
    recommendedAction: 'Replace pump and install AVR.',
    affectedInfrastructure: 'Borewell Motor',
    firstReportedAt: '2026-11-25T10:00:00Z',
    lastReportedAt: '2026-11-28T10:00:00Z',
    weeklyTrend: [{ week: 'W1', count: 2, repeatCount: 1 }],
    verificationStatus: 'Confirmed',
  };
  const iv1: PreventiveIntervention = {
    id: 'IV-1',
    clusterId: 'CL-001',
    clusterTitle: cluster.title,
    department: cluster.department,
    district: 'Sehore',
    title: 'Install AVR',
    actionPlan: 'Deploy AVR on borewell.',
    nodalOfficer: 'EE PHE Sehore',
    estimatedCostBand: '₹1.2L',
    status: 'Completed',
    priority: 'Critical',
    createdAt: '2026-11-20T10:00:00Z',
    completedAt: '2026-11-29T10:00:00Z',
    fieldNotes: [],
    baselineWeeklyComplaints: 10,
    postInterventionWeeklyComplaints: 2,
    repeatReductionPct: 80,
    preventedComplaintsEst: 24,
  };

  const dashboard = buildDashboardAggregation([c1, c2], [cluster], [iv1], {});
  assert.equal(dashboard.kpis.totalComplaintsAnalyzed, 2);
  assert.equal(dashboard.kpis.uniqueComplaintClusters, 1);
  assert.equal(dashboard.kpis.verifiedRootCausesCount, 1);
  assert.equal(dashboard.kpis.repeatComplaintPercentage, 50);
  assert.equal(dashboard.kpis.emergingHotspotsCount, 1);
  assert.equal(dashboard.kpis.completedInterventions, 1);
  assert.equal(dashboard.kpis.avgRepeatReductionPct, 80);
  assert.equal(dashboard.problemLocations.length, 2);
  assert.ok(typeof dashboard.problemLocations[0].lat === 'number');
  assert.ok(typeof dashboard.problemLocations[0].lng === 'number');
  assert.ok(typeof dashboard.mpDistricts[0].lat === 'number');
  assert.ok(typeof dashboard.mpDistricts[0].lng === 'number');
});

test('copilotService scopes District Officer queries and returns grounded citations', async () => {
  const { scopeAuthorizedRecords, queryGovernanceCopilot } = await import('./copilotService');
  const sehoreC = makeComplaint({ id: 'CMP-S1', district: 'Sehore', isRepeat: true });
  const indoreC = makeComplaint({
    id: 'CMP-I1',
    district: 'Indore',
    category: 'Road & Drain',
    department: 'PWD',
    semanticConceptTags: ['roads'],
  });
  const sehoreCluster: GrievanceCluster = {
    id: 'CL-S1',
    title: 'Sehore Water Failure',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    complaintCount: 4,
    repeatComplaintCount: 3,
    repeatRate: 75,
    anomalyZScore: 2.3,
    isAnomaly: true,
    severity: 'Critical',
    status: 'Active Hotspot',
    rootCauseSummary: 'Pump voltage burnout.',
    rootCauseEvidence: ['Repeated filings'],
    recommendedAction: 'Install AVR.',
    affectedInfrastructure: 'Overhead tank pump',
    firstReportedAt: '2026-11-20T00:00:00Z',
    lastReportedAt: '2026-11-29T00:00:00Z',
    weeklyTrend: [{ week: 'W1', count: 4, repeatCount: 3 }],
    verificationStatus: 'Confirmed',
  };

  const scoped = scopeAuthorizedRecords(
    [sehoreC, indoreC],
    [sehoreCluster],
    [],
    { role: 'District Officer', districtScope: 'Sehore', departmentScope: 'All' },
  );
  assert.equal(scoped.complaints.length, 1);
  assert.equal(scoped.complaints[0].district, 'Sehore');

  const answer = await queryGovernanceCopilot(
    'Which district has water supply recurrence?',
    { complaints: [sehoreC, indoreC], clusters: [sehoreCluster], interventions: [] },
    { role: 'State Administrator', districtScope: 'All', departmentScope: 'All' },
    'en',
  );
  assert.ok(answer.answer.length > 20);
  assert.ok(answer.citations.length >= 1);
  assert.ok(answer.uncertaintyNote.length > 10);
  assert.ok(answer.dateRange.includes('to'));
});

test('buildDigitalTwinPayload produces MP GeoJSON boundaries with zero citizen PII', async () => {
  const { buildDigitalTwinPayload } = await import('./mpBoundariesGeoJson');
  const c1 = makeComplaint({ id: 'CMP-T1', district: 'Sehore' });
  const cluster: GrievanceCluster = {
    id: 'CL-T1',
    title: 'Sehore Water Failure',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    complaintCount: 2,
    repeatComplaintCount: 1,
    repeatRate: 50,
    anomalyZScore: 2.1,
    isAnomaly: true,
    severity: 'Critical',
    status: 'Active Hotspot',
    rootCauseSummary: 'Pump damage',
    rootCauseEvidence: ['Logs'],
    recommendedAction: 'Replace pump',
    affectedInfrastructure: 'Pump #2',
    firstReportedAt: '2026-11-20T00:00:00Z',
    lastReportedAt: '2026-11-28T00:00:00Z',
    weeklyTrend: [{ week: 'W1', count: 2, repeatCount: 1 }],
  };

  const twin = buildDigitalTwinPayload([c1], [cluster], { serviceLayer: 'All' });
  assert.equal(twin.boundariesGeoJson.type, 'FeatureCollection');
  assert.ok(twin.boundariesGeoJson.features.length >= 12);
  assert.equal(twin.historicalSnapshots.length, 4);
  const serialized = JSON.stringify(twin);
  assert.equal(serialized.includes('maskedCitizenPhone'), false);
  assert.equal(serialized.includes('citizenHash'), false);
});

test('predictiveEngine generates forecasts, What-If simulations, scorecards, and clean public data', async () => {
  const {
    buildDepartmentScorecards,
    buildPredictiveAnalytics,
    buildPublicTransparencyData,
    runWhatIfSimulation,
  } = await import('./predictiveEngine');

  const c1 = makeComplaint({ id: 'CMP-P1', isRepeat: true, repeatCount: 4 });
  const c2 = makeComplaint({ id: 'CMP-P2', district: 'Bhopal', isRepeat: false, status: 'Resolved' });
  const cluster: GrievanceCluster = {
    id: 'CL-P1',
    title: 'Sehore Pump Cluster',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    complaintCount: 4,
    repeatComplaintCount: 3,
    repeatRate: 75,
    anomalyZScore: 2.4,
    isAnomaly: true,
    severity: 'Critical',
    status: 'Active Hotspot',
    rootCauseSummary: 'Voltage drop',
    rootCauseEvidence: ['Signal'],
    recommendedAction: 'Install AVR',
    affectedInfrastructure: 'Pump',
    firstReportedAt: '2026-11-20T00:00:00Z',
    lastReportedAt: '2026-11-29T00:00:00Z',
    weeklyTrend: [{ week: 'W1', count: 2, repeatCount: 1 }, { week: 'W2', count: 4, repeatCount: 3 }],
    verificationStatus: 'Confirmed',
  };

  const pred = buildPredictiveAnalytics([c1, c2], [cluster], 14);
  assert.equal(pred.horizonDays, 14);
  assert.ok(pred.forecastSeries.some((p) => p.isForecast && p.upper95 >= p.lower95));
  assert.ok(pred.estimationDisclaimer.toLowerCase().includes('statistical'));

  const sim = runWhatIfSimulation(
    {
      scenario: 'increase_maintenance',
      district: 'All',
      department: 'All',
      intensityPct: 60,
      horizonDays: 28,
    },
    [c1, c2],
    [cluster],
  );
  assert.ok(sim.simulatedWeeklyComplaints <= sim.baselineWeeklyComplaints);
  assert.ok(sim.uncertaintyBounds.optimisticPct <= sim.uncertaintyBounds.expectedPct);
  assert.ok(sim.uncertaintyBounds.expectedPct <= sim.uncertaintyBounds.conservativePct);

  const scorecards = buildDepartmentScorecards([c1, c2], [cluster], []);
  assert.ok(scorecards.scorecards.length >= 1);
  assert.ok(scorecards.methodologyNote.length > 20);

  const pub = buildPublicTransparencyData([c1, c2], [cluster], []);
  assert.equal(pub.statewideSummary.totalAggregatedGrievances, 2);
  const pubJson = JSON.stringify(pub);
  assert.equal(pubJson.includes('citizenHash'), false);
  assert.equal(pubJson.includes('maskedCitizenPhone'), false);
});

test('graphEngine, documentService, and workflowEngine behave deterministically', async () => {
  const { buildKnowledgeGraph } = await import('./graphEngine');
  const { sanitizeDocumentFileName, validateBase64Document } = await import('./documentService');
  const { doesComplaintMatchRule, evaluateWorkflowsForComplaint } = await import('./workflowEngine');

  const c1 = makeComplaint({ id: 'CMP-G1', clusterId: 'CL-G1', severity: 'Critical', repeatCount: 4 });
  const cluster: GrievanceCluster = {
    id: 'CL-G1',
    title: 'Sehore Water Cluster',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    complaintCount: 4,
    repeatComplaintCount: 3,
    repeatRate: 75,
    anomalyZScore: 2.2,
    isAnomaly: true,
    severity: 'Critical',
    status: 'Active Hotspot',
    rootCauseSummary: 'Pump voltage surge',
    rootCauseEvidence: ['Logs'],
    recommendedAction: 'Install stabilizer',
    affectedInfrastructure: 'Pump',
    firstReportedAt: '2026-11-20T00:00:00Z',
    lastReportedAt: '2026-11-29T00:00:00Z',
    weeklyTrend: [{ week: 'W1', count: 4, repeatCount: 3 }],
  };

  const graph = buildKnowledgeGraph([c1], [cluster], []);
  assert.ok(graph.nodes.some((n) => n.type === 'rootCause'));
  assert.ok(graph.edges.some((e) => e.relationship === 'HYPOTHESIZED_CAUSE'));

  assert.equal(sanitizeDocumentFileName('../../etc/passwd?bad.pdf'), 'passwd_bad.pdf');
  const validPdfB64 = Buffer.from('%PDF-1.4\n1 0 obj\n(Water supply audit note)\nendobj', 'utf-8').toString('base64');
  assert.equal(validateBase64Document('application/pdf', validPdfB64).valid, true);
  const bogusPdfB64 = Buffer.from('NOT_A_REAL_PDF_FILE', 'utf-8').toString('base64');
  assert.equal(validateBase64Document('application/pdf', bogusPdfB64).valid, false);

  const rule = {
    id: 'WF-TEST',
    name: 'Sehore Critical Escalation',
    enabled: true,
    description: 'Escalate critical Sehore water repeats.',
    condition: {
      district: 'Sehore',
      department: 'All',
      category: 'All',
      minRepeatCount: 3,
      minSeverity: 'High' as const,
    },
    action: {
      alertSeverity: 'Critical' as const,
      assignToRole: 'District Officer' as const,
      escalationDeadlineHours: 12,
      requiresOfficerApproval: true,
      notifyChannels: ['Portal'],
    },
    createdBy: 'admin@mp.gov.in',
    createdAt: '2026-11-29T00:00:00Z',
    triggerCount: 0,
  };
  assert.equal(doesComplaintMatchRule(c1, rule), true);
  const logs = evaluateWorkflowsForComplaint(c1, [rule]);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].approvalStatus, 'Awaiting Approval');
});


