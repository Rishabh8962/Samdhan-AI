import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type {
  ActiveSessionRecord,
  AuditLogEntry,
  FailedLoginAttempt,
  UserAccount,
  UserRole,
} from '../src/types';

// Runtime-ephemeral fallback if SESSION_SECRET is unset (never hardcoded secret)
const TOKEN_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  'Super Administrator': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'manage:interventions',
    'ingest:datasets',
    'manage:taxonomy',
    'manage:users',
    'manage:workflows',
    'manage:documents',
    'security:admin',
    'read:audit',
    'export:reports',
  ],
  'State Administrator': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'manage:interventions',
    'ingest:datasets',
    'manage:taxonomy',
    'manage:users',
    'manage:workflows',
    'manage:documents',
    'security:admin',
    'read:audit',
    'export:reports',
  ],
  'Department Administrator': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'manage:interventions',
    'ingest:datasets',
    'manage:taxonomy',
    'manage:workflows',
    'manage:documents',
    'export:reports',
  ],
  'District Officer': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'manage:interventions',
    'manage:documents',
    'export:reports',
  ],
  'Data Analyst': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'ingest:datasets',
    'manage:documents',
    'export:reports',
  ],
  Auditor: ['read:all', 'read:audit', 'export:reports'],
};

// Active Session & Security Telemetry Registry
const activeSessionsMap = new Map<string, ActiveSessionRecord>();
const revokedSessionIds = new Set<string>();
const failedLoginAttempts: FailedLoginAttempt[] = [];

export function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export interface TokenPayload {
  sid: string;
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  departmentScope: string;
  districtScope: string;
  exp: number;
}

export function signSessionToken(
  user: Omit<UserAccount, 'passwordHash'>,
  options?: { isDemoSession?: boolean },
): {
  token: string;
  expiresAt: string;
  sid: string;
} {
  const nowIso = new Date().toISOString();
  const expMs = Date.now() + 12 * 60 * 60 * 1000;
  const expiresAt = new Date(expMs).toISOString();
  const sid = `SES-${crypto.randomBytes(8).toString('hex')}`;

  const payload: TokenPayload = {
    sid,
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    departmentScope: user.departmentScope,
    districtScope: user.districtScope,
    exp: expMs,
  };

  activeSessionsMap.set(sid, {
    sid,
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    districtScope: user.districtScope,
    issuedAt: nowIso,
    expiresAt,
    lastSeenAt: nowIso,
    isDemoSession: Boolean(options?.isDemoSession),
    revoked: false,
  });

  // Cap active session registry cleanly
  if (activeSessionsMap.size > 150) {
    const oldestKey = activeSessionsMap.keys().next().value;
    if (oldestKey) activeSessionsMap.delete(oldestKey);
  }

  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return {
    token: `${body}.${sig}`,
    expiresAt,
    sid,
  };
}

export function verifySessionToken(token: string): TokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (parsed.sid && revokedSessionIds.has(parsed.sid)) return null;
    if (parsed.sid) {
      const existing = activeSessionsMap.get(parsed.sid);
      if (existing) {
        existing.lastSeenAt = new Date().toISOString();
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function listActiveSessions(): ActiveSessionRecord[] {
  const now = Date.now();
  return Array.from(activeSessionsMap.values())
    .filter((s) => new Date(s.expiresAt).getTime() > now)
    .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
}

export function revokeSessionById(sid: string): ActiveSessionRecord | null {
  revokedSessionIds.add(sid);
  const rec = activeSessionsMap.get(sid);
  if (rec) {
    rec.revoked = true;
    return rec;
  }
  return null;
}

export function recordFailedLogin(email: string, reason: string, ip = '127.0.0.1'): void {
  failedLoginAttempts.unshift({
    id: `FAIL-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    email,
    reason,
    ip,
  });
  if (failedLoginAttempts.length > 100) {
    failedLoginAttempts.length = 100;
  }
}

export function getFailedLogins(): FailedLoginAttempt[] {
  return failedLoginAttempts.slice();
}

export function hasPermission(role: UserRole, permission: string): boolean {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes(permission);
}

export interface AuthenticatedRequest extends Request {
  authUser?: TokenPayload;
}

export function createAuditEntry(
  actorEmail: string,
  actorRole: string,
  action: string,
  resource: string,
  outcome: AuditLogEntry['outcome'],
  details: string,
): AuditLogEntry {
  return {
    id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    actorEmail,
    actorRole,
    action,
    resource,
    outcome,
    details,
  };
}

export function extractBearerUser(req: AuthenticatedRequest): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return verifySessionToken(token);
}

export function requirePermission(
  permission: string,
  recordAudit: (entry: AuditLogEntry) => void,
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = extractBearerUser(req);
    if (!user) {
      recordAudit(
        createAuditEntry(
          'anonymous',
          'Unauthenticated',
          permission,
          req.originalUrl,
          'DENIED',
          'Missing, expired, or revoked Bearer authentication token.',
        ),
      );
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }

    if (!hasPermission(user.role, permission)) {
      recordAudit(
        createAuditEntry(
          user.email,
          user.role,
          permission,
          req.originalUrl,
          'DENIED',
          `Role "${user.role}" lacks required permission "${permission}".`,
        ),
      );
      res.status(403).json({
        error: `Access denied for role ${user.role}. Required permission: ${permission}.`,
      });
      return;
    }

    req.authUser = user;
    next();
  };
}

// Simple sliding-window in-memory rate limiter for API endpoints
const rateBuckets = new Map<string, number[]>();

export function apiRateLimiter(maxRequestsPerMin = 240) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const windowStart = now - 60_000;
    const timestamps = (rateBuckets.get(ip) || []).filter((t) => t > windowStart);
    if (timestamps.length >= maxRequestsPerMin) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please pause briefly before sending more requests.',
      });
      return;
    }
    timestamps.push(now);
    rateBuckets.set(ip, timestamps);
    next();
  };
}
