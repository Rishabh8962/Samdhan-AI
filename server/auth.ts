import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuditLogEntry, UserAccount, UserRole } from '../src/types';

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
    'export:reports',
  ],
  'District Officer': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'manage:interventions',
    'export:reports',
  ],
  'Data Analyst': [
    'read:all',
    'write:complaints',
    'verify:clusters',
    'ingest:datasets',
    'export:reports',
  ],
  Auditor: ['read:all', 'read:audit', 'export:reports'],
};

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

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  departmentScope: string;
  districtScope: string;
  exp: number;
}

export function signSessionToken(user: Omit<UserAccount, 'passwordHash'>): {
  token: string;
  expiresAt: string;
} {
  const expMs = Date.now() + 12 * 60 * 60 * 1000;
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    departmentScope: user.departmentScope,
    districtScope: user.districtScope,
    exp: expMs,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return {
    token: `${body}.${sig}`,
    expiresAt: new Date(expMs).toISOString(),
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
    return parsed;
  } catch {
    return null;
  }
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
          'Missing or invalid Bearer authentication token.',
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

export function apiRateLimiter(maxRequestsPerMin = 180) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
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
