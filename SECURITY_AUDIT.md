# Security Audit — Samadhan AI

**Scope:** Express API (`server.ts`), authentication & RBAC (`server/auth.ts`), data store (`server/store.ts`), Gemini integration (`server/geminiService.ts`), React frontend (`src/`).

---

## 1. Baseline Findings (Pre-Remediation)

| ID | Category | Finding | Severity | Status |
|---|---|---|---|---|
| SEC-01 | Authentication | `LoginPage.tsx` simulated login in client state without server verification or password checking. | High | Remediating in Phase 1 |
| SEC-02 | Authorization (RBAC) | `/api/*` endpoints accepted unauthenticated requests and performed no role permission checks. | High | Remediating in Phase 1 |
| SEC-03 | Audit Logging | No immutable audit log recorded login attempts, officer verifications, intervention approvals, or 403 denials. | Medium | Remediating in Phase 1 |
| SEC-04 | Rate Limiting | `/api/complaints` and `/api/complaints/semantic-search` lacked request rate throttling. | Medium | Remediating in Phase 1 |
| SEC-05 | Secrets & PII | `GEMINI_API_KEY` stays server-side only; `maskPII()` redacts phone, Aadhaar, and email on ingestion. | Low | Verified & Maintained |
| SEC-06 | Token Storage | Session state kept in React JS memory (never `localStorage`/`sessionStorage`) to prevent XSS token theft. | Low | Enforced |

## 2. Implemented Safeguards Checklist

- **Password Storage**: `crypto.scryptSync` with 16-byte per-user random salt and `crypto.timingSafeEqual` verification.
- **Session Tokens**: HMAC-SHA256 signed Bearer tokens (`exp`, `sub`, `role`) verified server-side; signing secret from `process.env.SESSION_SECRET` with `crypto.randomBytes(32)` runtime fallback.
- **Backend RBAC**: 6 roles (`Super Administrator`, `State Administrator`, `Department Administrator`, `District Officer`, `Data Analyst`, `Auditor`) enforced on every protected mutation and admin read endpoint.
- **Input Validation**: All POST/PATCH payloads validated via `zod` schemas with bounded string/file sizes (`1mb` JSON / bounded CSV ingestion).
- **XSS & Injection**: React text bindings only (no `dangerouslySetInnerHTML`), parameterized in-memory store queries, no shell execution on user inputs.
- **PII Redaction**: Automatic redaction of 10-digit Indian mobile numbers, 12-digit Aadhaar patterns, and email addresses before persistence and display.
- **HTTP Security Headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` set on responses.
