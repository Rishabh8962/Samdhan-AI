import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from './app';

let baseUrl = '';
let closeServer: (() => Promise<void>) | null = null;
let adminToken = '';
let auditorToken = '';
const tempStoreFile = path.join(os.tmpdir(), `samadhan-api-test-${Date.now()}.json`);

test.before(async () => {
  process.env.SAMADHAN_STORE_PATH = tempStoreFile;
  const app = createApp();
  await new Promise<void>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      closeServer = () => new Promise<void>((r) => server.close(() => r()));
      resolve();
    });
  });

  const adminRes = await fetch(`${baseUrl}/api/auth/demo-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'State Administrator' }),
  });
  const adminJson = (await adminRes.json()) as { token: string };
  adminToken = adminJson.token;

  const audRes = await fetch(`${baseUrl}/api/auth/demo-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'Auditor' }),
  });
  const audJson = (await audRes.json()) as { token: string };
  auditorToken = audJson.token;
});

test.after(async () => {
  if (closeServer) await closeServer();
  if (fs.existsSync(tempStoreFile)) {
    fs.unlinkSync(tempStoreFile);
  }
  delete process.env.SAMADHAN_STORE_PATH;
});

test('Scenario 1 & Performance: Dashboard loads 520+ corpus metrics quickly', async () => {
  const start = performance.now();
  const res = await fetch(`${baseUrl}/api/dashboard`);
  const elapsedMs = performance.now() - start;
  assert.equal(res.status, 200);
  const data = (await res.json()) as {
    kpis: { totalComplaintsAnalyzed: number; verifiedRootCausesCount: number };
    mpDistricts: unknown[];
    recentAlerts: unknown[];
  };
  assert.ok(data.kpis.totalComplaintsAnalyzed >= 520);
  assert.ok(data.mpDistricts.length >= 12);
  assert.ok(elapsedMs < 2000, `Dashboard took ${elapsedMs.toFixed(1)}ms`);
});

test('Scenario 7 (RBAC): Unauthenticated and Auditor write requests are rejected with 401/403 and logged', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Unauthorized test grievance payload.' }),
  });
  assert.equal(unauthRes.status, 401);

  const auditorRes = await fetch(`${baseUrl}/api/interventions/IV-101`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auditorToken}`,
    },
    body: JSON.stringify({ status: 'Approved' }),
  });
  assert.equal(auditorRes.status, 403);

  const logsRes = await fetch(`${baseUrl}/api/audit-logs`, {
    headers: { Authorization: `Bearer ${auditorToken}` },
  });
  assert.equal(logsRes.status, 200);
  const logsJson = (await logsRes.json()) as { logs: Array<{ outcome: string }> };
  assert.ok(logsJson.logs.some((l) => l.outcome === 'DENIED'));
});

test('Scenario 1 & 3: Bilingual Hindi complaint ingestion, PII redaction, pagination, and cluster linkage', async () => {
  const ingestRes = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      text: 'सीहोर के ग्राम खेरी में 6 दिन से नल जल पानी नहीं आ रहा है, संपर्क 9826012345',
      district: 'Sehore',
      isRepeat: true,
    }),
  });
  assert.equal(ingestRes.status, 201);
  const ingestJson = (await ingestRes.json()) as {
    complaint: { id: string; originalText: string; language: string; clusterId: string | null };
  };
  assert.equal(ingestJson.complaint.language, 'hi');
  assert.equal(ingestJson.complaint.originalText.includes('9826012345'), false);

  const pageRes = await fetch(`${baseUrl}/api/complaints?page=1&pageSize=20&sortBy=date_desc`);
  assert.equal(pageRes.status, 200);
  const pageJson = (await pageRes.json()) as { complaints: unknown[]; total: number; totalPages: number };
  assert.equal(pageJson.complaints.length, 20);
  assert.ok(pageJson.total >= 520);
  assert.ok(pageJson.totalPages >= 26);
});

test('Scenario 2: Resolution quality flags ineffective closures and accepts officer review', async () => {
  const res = await fetch(`${baseUrl}/api/resolution-quality?flag=Potentially%20Ineffective`);
  assert.equal(res.status, 200);
  const json = (await res.json()) as {
    summary: { potentiallyIneffectiveCount: number };
    assessments: Array<{ complaintId: string; flag: string }>;
  };
  assert.ok(json.summary.potentiallyIneffectiveCount > 0);
  assert.ok(json.assessments.length > 0);

  const targetId = json.assessments[0].complaintId;
  const revRes = await fetch(`${baseUrl}/api/resolution-quality/${encodeURIComponent(targetId)}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      officerReviewNote: 'Verified weak closure during automated integration test.',
    }),
  });
  assert.equal(revRes.status, 200);
});

test('Scenario 4 & 5: Cluster hypothesis verification and 11-status intervention transition', async () => {
  const verifyRes = await fetch(`${baseUrl}/api/clusters/CL-001/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      status: 'Confirmed',
      comment: 'Sub-engineer verified voltage fluctuation burns submersible pumps.',
    }),
  });
  assert.equal(verifyRes.status, 200);
  const verifyJson = (await verifyRes.json()) as {
    cluster: { verificationStatus: string };
  };
  assert.equal(verifyJson.cluster.verificationStatus, 'Confirmed');

  const createIvRes = await fetch(`${baseUrl}/api/interventions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      clusterId: 'CL-001',
      title: 'Test AVR Stabilization Drive',
      actionPlan: 'Install voltage stabilizers on 3 rural borewell feeders.',
      nodalOfficer: 'EE PHED Sehore',
    }),
  });
  assert.equal(createIvRes.status, 201);
  const createdIv = (await createIvRes.json()) as { intervention: { id: string } };

  const patchIvRes = await fetch(`${baseUrl}/api/interventions/${createdIv.intervention.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ status: 'Monitoring', fieldNote: 'Entered 14-day monitoring.' }),
  });
  assert.equal(patchIvRes.status, 200);
});

test('Scenario 6: CSV batch import deduplicates, masks PII, and generates audit job report', async () => {
  const uniqueRef = `CM181-TEST-${Date.now()}`;
  const csv = `helplineRef,district,department,status,phone,description\n${uniqueRef},Bhopal,Public Health Engineering (PHED),Reopened,9826099887,Bhopal Kolar road water pipe broken again call 9826099887\n${uniqueRef},Bhopal,Public Health Engineering (PHED),Reopened,9826099887,Duplicate row test`;

  const impRes = await fetch(`${baseUrl}/api/datasets/import`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      fileName: 'integration-test.csv',
      format: 'CSV',
      content: csv,
    }),
  });
  assert.equal(impRes.status, 201);
  const impJson = (await impRes.json()) as {
    job: { acceptedRows: number; duplicateRows: number; piiRedactedCount: number };
  };
  assert.equal(impJson.job.acceptedRows, 1);
  assert.equal(impJson.job.duplicateRows, 1);
  assert.equal(impJson.job.piiRedactedCount, 1);
});

test('Taxonomy, Analytics Evaluation, and PII-masked CSV export endpoints respond cleanly', async () => {
  const [taxRes, anaRes, csvRes] = await Promise.all([
    fetch(`${baseUrl}/api/taxonomy`),
    fetch(`${baseUrl}/api/analytics`),
    fetch(`${baseUrl}/api/reports/export.csv`),
  ]);
  assert.equal(taxRes.status, 200);
  assert.equal(anaRes.status, 200);
  const anaJson = (await anaRes.json()) as {
    aiEvaluation: { rootCauseAcceptanceRate: number };
  };
  assert.ok(
    anaJson.aiEvaluation.rootCauseAcceptanceRate >= 0 &&
      anaJson.aiEvaluation.rootCauseAcceptanceRate <= 1,
  );
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.startsWith('helplineRef,registeredAt,district'));
});

test('Samadhan 2.0: Copilot, Digital Twin, Predictions, What-If, Knowledge Graph, and Scorecards respond cleanly', async () => {
  const [twinRes, predRes, graphRes, scoreRes] = await Promise.all([
    fetch(`${baseUrl}/api/digital-twin?serviceLayer=All`),
    fetch(`${baseUrl}/api/predictions?horizonDays=14`),
    fetch(`${baseUrl}/api/knowledge-graph?district=All`),
    fetch(`${baseUrl}/api/departments/scorecards`),
  ]);

  assert.equal(twinRes.status, 200);
  const twinJson = (await twinRes.json()) as {
    boundariesGeoJson: { features: unknown[] };
    historicalSnapshots: unknown[];
  };
  assert.ok(twinJson.boundariesGeoJson.features.length >= 12);
  assert.equal(twinJson.historicalSnapshots.length, 4);

  assert.equal(predRes.status, 200);
  const predJson = (await predRes.json()) as { forecastSeries: unknown[]; districtRisks: unknown[] };
  assert.ok(predJson.forecastSeries.length >= 20);
  assert.ok(predJson.districtRisks.length >= 12);

  assert.equal(graphRes.status, 200);
  const graphJson = (await graphRes.json()) as { nodes: unknown[]; edges: unknown[] };
  assert.ok(graphJson.nodes.length > 5 && graphJson.edges.length > 5);

  assert.equal(scoreRes.status, 200);
  const scoreJson = (await scoreRes.json()) as { scorecards: unknown[] };
  assert.ok(scoreJson.scorecards.length >= 3);

  const copilotRes = await fetch(`${baseUrl}/api/copilot/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      query: 'Which district has the highest water-supply recurrence?',
      language: 'en',
    }),
  });
  assert.equal(copilotRes.status, 200);
  const copilotJson = (await copilotRes.json()) as {
    answer: string;
    citations: unknown[];
    sources: unknown[];
  };
  assert.ok(copilotJson.answer.length > 20);
  assert.ok(copilotJson.citations.length >= 1);
  assert.ok(copilotJson.sources.length >= 1);

  const simRes = await fetch(`${baseUrl}/api/simulations/what-if`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scenario: 'increase_maintenance',
      district: 'Sehore',
      department: 'All',
      intensityPct: 60,
      horizonDays: 28,
    }),
  });
  assert.equal(simRes.status, 200);
  const simJson = (await simRes.json()) as {
    baselineWeeklyComplaints: number;
    simulatedWeeklyComplaints: number;
  };
  assert.ok(simJson.simulatedWeeklyComplaints <= simJson.baselineWeeklyComplaints);
});

test('Samadhan 2.0: Document OCR upload validates magic bytes, flags OCR Unverified, and supports officer verification', async () => {
  const bogusRes = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      fileName: 'malicious.pdf',
      mimeType: 'application/pdf',
      base64Content: Buffer.from('NOT_A_PDF_HEADER').toString('base64'),
      district: 'Sehore',
      department: 'Public Health Engineering (PHED)',
      linkedComplaintIds: [],
    }),
  });
  assert.equal(bogusRes.status, 400);

  const validPdf = Buffer.from(
    '%PDF-1.4\n1 0 obj\n(Pump feeder burnout inspection in Sehore Kheri ward)\nendobj',
    'utf-8',
  ).toString('base64');
  const uploadRes = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      fileName: 'sehore-inspection.pdf',
      mimeType: 'application/pdf',
      base64Content: validPdf,
      district: 'Sehore',
      department: 'Public Health Engineering (PHED)',
      linkedComplaintIds: ['CMP-001'],
    }),
  });
  assert.equal(uploadRes.status, 201);
  const uploaded = (await uploadRes.json()) as {
    document: { id: string; verificationStatus: string };
  };
  assert.equal(uploaded.document.verificationStatus, 'Unverified — Requires Officer Review');

  const verifyRes = await fetch(`${baseUrl}/api/documents/${uploaded.document.id}/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      verificationStatus: 'Verified by Officer',
      officerVerificationNote: 'Cross-checked against field engineer register.',
    }),
  });
  assert.equal(verifyRes.status, 200);
  const verified = (await verifyRes.json()) as { document: { verificationStatus: string } };
  assert.equal(verified.document.verificationStatus, 'Verified by Officer');
});

test('Samadhan 2.0: Workflows enforce RBAC for Auditor, create/test-run rules, and Public Portal omits PII', async () => {
  const audWfRes = await fetch(`${baseUrl}/api/workflows`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auditorToken}`,
    },
    body: JSON.stringify({
      name: 'Unauthorized Rule',
      description: 'Auditor cannot create escalation workflows',
      condition: { district: 'All', department: 'All', category: 'All', minRepeatCount: 2, minSeverity: 'High' },
      action: {
        alertSeverity: 'High',
        assignToRole: 'District Officer',
        escalationDeadlineHours: 24,
        requiresOfficerApproval: true,
        notifyChannels: ['Portal'],
      },
    }),
  });
  assert.equal(audWfRes.status, 403);

  const createWfRes = await fetch(`${baseUrl}/api/workflows`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      name: 'Bhopal Repeat Escalation',
      description: 'Escalate high severity repeat complaints in Bhopal',
      condition: { district: 'Bhopal', department: 'All', category: 'All', minRepeatCount: 2, minSeverity: 'High' },
      action: {
        alertSeverity: 'Critical',
        assignToRole: 'District Officer',
        escalationDeadlineHours: 12,
        requiresOfficerApproval: true,
        notifyChannels: ['District Nodal Portal'],
      },
    }),
  });
  assert.equal(createWfRes.status, 201);
  const createdWf = (await createWfRes.json()) as { workflow: { id: string } };

  const runWfRes = await fetch(`${baseUrl}/api/workflows/${createdWf.workflow.id}/run`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(runWfRes.status, 200);

  const [pubRes, pubCsvRes] = await Promise.all([
    fetch(`${baseUrl}/api/public/transparency`),
    fetch(`${baseUrl}/api/public/report.csv`),
  ]);
  assert.equal(pubRes.status, 200);
  const pubText = await pubRes.text();
  assert.equal(pubText.includes('citizenHash'), false);
  assert.equal(pubText.includes('maskedCitizenPhone'), false);
  assert.equal(pubText.includes('ps.samadhan@mp.gov.in'), false);
  assert.equal(pubCsvRes.status, 200);
});

test('Samadhan 2.0: Security overview lists active sessions and session revocation + logout invalidate tokens', async () => {
  const tempRes = await fetch(`${baseUrl}/api/auth/demo-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'Data Analyst' }),
  });
  const tempJson = (await tempRes.json()) as { token: string };

  const secRes = await fetch(`${baseUrl}/api/security/overview`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(secRes.status, 200);
  const secJson = (await secRes.json()) as {
    activeSessions: Array<{ sid: string; role: string; revoked: boolean }>;
  };
  const analystSession = secJson.activeSessions.find((s) => s.role === 'Data Analyst' && !s.revoked);
  assert.ok(analystSession);

  const revRes = await fetch(`${baseUrl}/api/security/sessions/${analystSession!.sid}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(revRes.status, 200);

  const blockedAfterRevoke = await fetch(`${baseUrl}/api/documents`, {
    headers: { Authorization: `Bearer ${tempJson.token}` },
  });
  assert.equal(blockedAfterRevoke.status, 401);

  // Also test logout invalidation
  const temp2Res = await fetch(`${baseUrl}/api/auth/demo-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'District Officer' }),
  });
  const temp2Json = (await temp2Res.json()) as { token: string };
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${temp2Json.token}` },
  });
  assert.equal(logoutRes.status, 200);
  const blockedAfterLogout = await fetch(`${baseUrl}/api/documents`, {
    headers: { Authorization: `Bearer ${temp2Json.token}` },
  });
  assert.equal(blockedAfterLogout.status, 401);
});

test('Vercel compatibility: /api/public/config returns runtime config without leaking secrets and api/index handles requests', async () => {
  const prevMaps = process.env.GOOGLE_MAPS_API_KEY;
  process.env.GOOGLE_MAPS_API_KEY = 'test-runtime-maps-key';
  try {
    const cfgRes = await fetch(`${baseUrl}/api/public/config`);
    assert.equal(cfgRes.status, 200);
    const cfgJson = (await cfgRes.json()) as {
      googleMapsApiKey: string;
      geminiConfigured: boolean;
      geminiApiKey?: string;
    };
    assert.ok(typeof cfgJson.googleMapsApiKey === 'string' && cfgJson.googleMapsApiKey.length > 0);
    assert.equal(typeof cfgJson.geminiConfigured, 'boolean');
    assert.equal('geminiApiKey' in cfgJson, false);

    // Verify Vercel serverless handler handles rewritten __samadhan_path + pre-parsed req.body for login
    const http = await import('http');
    const { default: vercelHandler } = await import('../server/vercelHandler');
    assert.equal(typeof vercelHandler, 'function');

    const srv = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        if (chunks.length > 0) {
          (req as typeof req & { body?: unknown }).body = JSON.parse(
            Buffer.concat(chunks).toString('utf-8'),
          );
        }
        vercelHandler(req, res);
      });
    });

    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    try {
      const port = (srv.address() as AddressInfo).port;
      const demoViaRewrite = await fetch(
        `http://127.0.0.1:${port}/api/index.mjs?__samadhan_path=auth/demo-session`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'State Administrator' }),
        },
      );
      assert.equal(demoViaRewrite.status, 200);
      const demoJson = (await demoViaRewrite.json()) as { token?: string };
      assert.ok(demoJson.token && demoJson.token.includes('.'));
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  } finally {
    if (prevMaps === undefined) {
      delete process.env.GOOGLE_MAPS_API_KEY;
    } else {
      process.env.GOOGLE_MAPS_API_KEY = prevMaps;
    }
  }
});


