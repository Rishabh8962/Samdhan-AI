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
