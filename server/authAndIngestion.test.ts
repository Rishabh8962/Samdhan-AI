import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFailedLogins,
  hashPassword,
  hasPermission,
  listActiveSessions,
  recordFailedLogin,
  revokeSessionById,
  ROLE_PERMISSIONS,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth';
import { parseCsvRows } from './intelligenceEngine';
import type { UserAccount } from '../src/types';

const sampleOfficer: Omit<UserAccount, 'passwordHash'> = {
  id: 'usr-dist',
  name: 'R.K. Deshmukh, Nodal Officer',
  email: 'collector.sehore@mp.gov.in',
  role: 'District Officer',
  departmentScope: 'All',
  districtScope: 'Sehore',
  active: true,
  createdAt: '2026-11-01T00:00:00Z',
};

test('hashPassword and verifyPassword use salted scrypt timing-safe verification', () => {
  const stored = hashPassword('Samadhan@MP181');
  assert.ok(stored.includes(':'));
  assert.equal(verifyPassword('Samadhan@MP181', stored), true);
  assert.equal(verifyPassword('WrongPassword', stored), false);
});

test('signSessionToken, verifySessionToken, listActiveSessions, and revokeSessionById work end-to-end', () => {
  const { token, sid } = signSessionToken(sampleOfficer, { isDemoSession: true });

  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified?.role, 'District Officer');
  assert.equal(verified?.districtScope, 'Sehore');
  assert.equal(verified?.sid, sid);

  // Tamper signature
  const tampered = `${token.slice(0, -4)}zzzz`;
  assert.equal(verifySessionToken(tampered), null);

  // Active session lookup & revocation
  const active = listActiveSessions();
  assert.ok(active.some((s) => s.sid === sid && s.revoked === false));

  const revoked = revokeSessionById(sid);
  assert.ok(revoked);
  assert.equal(revoked?.revoked, true);
  assert.equal(verifySessionToken(token), null);
});

test('recordFailedLogin tracks failed attempts in security telemetry', () => {
  recordFailedLogin('intruder@mp.gov.in', 'Invalid passcode supplied', '10.10.0.5');
  const recent = getFailedLogins();
  assert.ok(recent.some((f) => f.email === 'intruder@mp.gov.in' && f.ip === '10.10.0.5'));
});

test('RBAC ROLE_PERMISSIONS enforces strict read-only boundaries for Auditor', () => {
  const auditorPerms = ROLE_PERMISSIONS.Auditor;
  assert.equal(auditorPerms.includes('read:all'), true);
  assert.equal(auditorPerms.includes('read:audit'), true);
  assert.equal(auditorPerms.includes('export:reports'), true);

  assert.equal(hasPermission('Auditor', 'write:complaints'), false);
  assert.equal(hasPermission('Auditor', 'verify:clusters'), false);
  assert.equal(hasPermission('Auditor', 'manage:interventions'), false);
  assert.equal(hasPermission('Auditor', 'manage:workflows'), false);
  assert.equal(hasPermission('Auditor', 'manage:documents'), false);
  assert.equal(hasPermission('Auditor', 'security:admin'), false);
  assert.equal(hasPermission('State Administrator', 'security:admin'), true);
});

test('parseCsvRows parses quoted commas and CRLF lines safely', () => {
  const csv = `helplineRef,district,description\r\n"CM181-99",Sehore,"No drinking water, Ward 9 pump broken"\r\n"CM181-100",Bhopal,"Drainage blocked near Kolar"`;
  const parsed = parseCsvRows(csv);
  assert.deepEqual(parsed.headers, ['helplineRef', 'district', 'description']);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0][2], 'No drinking water, Ward 9 pump broken');
  assert.equal(parsed.rows[1][1], 'Bhopal');
});
