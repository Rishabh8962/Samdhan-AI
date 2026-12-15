# Security Audit — Samadhan AI 2.0

**Scope:** Express API (`server.ts`), authentication, session registry & RBAC (`server/auth.ts`), data store (`server/store.ts`), Copilot & document OCR services (`server/copilotService.ts`, `server/documentService.ts`), Gemini integration (`server/geminiService.ts`), and React frontend (`src/`).

---

## 1. Security Posture & Remediation Status

| ID | Category | Control & Audit Verification | Severity | Status |
|---|---|---|---|---|
| SEC-01 | Authentication | Server-verified `scrypt` password hashing (16-byte salt + `crypto.timingSafeEqual`) and demo role session issuance (`POST /api/auth/demo-session`). | High | Implemented & Tested |
| SEC-02 | Authorization (RBAC) | 6-tier server-enforced RBAC (`Super Administrator`, `State Administrator`, `Department Administrator`, `District Officer`, `Data Analyst`, `Auditor`) across mutations, workflow rules, document uploads, and admin reads. | High | Implemented & Tested |
| SEC-03 | Session Governance | Active HMAC-SHA256 Bearer token registry with instant server-side revocation (`POST /api/auth/sessions/:id/revoke`), explicit sign-out invalidation (`POST /api/auth/logout`), and failed-auth telemetry. | High | Implemented & Tested |
| SEC-04 | Audit Logging | Immutable security & workflow audit trail capturing `ALLOWED` and `DENIED` (403) events across auth, ingestion, cluster verification, OCR uploads, and workflow runs. | Medium | Implemented & Tested |
| SEC-05 | Document Upload Safety | Magic-byte validation (`%PDF`, PNG, JPEG, WEBP) on `/api/documents/upload`, bounded payload checks, PII redaction on extracted text, and mandatory `Unverified — Requires Officer Review` state. | Medium | Implemented & Tested |
| SEC-06 | Secrets & Zero-PII Surfaces | `GEMINI_API_KEY` stays server-side only; `maskPII()` redacts phone numbers, Aadhaar IDs, and emails; Digital Twin & Public Transparency Portal strictly omit citizen PII and audit trails. | Low | Verified & Enforced |
| SEC-07 | Client Token Hygiene | Session tokens held strictly in React JS memory (never `localStorage`/`sessionStorage`), paired with `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers. | Low | Enforced |

## 2. Implemented Safeguards Checklist

- **Password Storage**: `crypto.scryptSync` with 16-byte per-user random salt and `crypto.timingSafeEqual` verification.
- **Session Tokens**: HMAC-SHA256 signed Bearer tokens (`exp`, `sub`, `role`, `jti`) checked against the active session registry on every protected route.
- **Input Validation**: All POST/PATCH payloads validated via `zod` schemas with bounded payload limits.
- **XSS & Injection**: React text bindings only (no `dangerouslySetInnerHTML`), parameterized store queries, no shell execution on user inputs.
- **Epistemic & Human-in-the-Loop Guardrails**: AI Copilot, Predictive Surges, What-If Simulator, and Document OCR explicitly label probabilistic/unverified outputs and require officer approval before operational closure.
