# Implementation Roadmap — Samadhan AI

## Phase 1: Security, Auth & Data Model Foundation
- Extend `src/types.ts` with normalized entities: `UserAccount`, `RoleDefinition`, `AuditLogEntry`, `TaxonomyNode`, `ResolutionAssessment`, `ImportJobRecord`, `VerificationEntry`, and expanded cluster/intervention/complaint fields.
- Implement `server/auth.ts`: `scrypt` password hashing, HMAC-SHA256 Bearer token verification, 6 RBAC roles, permission guards, rate limiter, and audit trail logging.
- Expand `server/seedData.ts` to 520 realistic synthetic Madhya Pradesh CM Helpline 181 records (marked `isDemonstrationData: true`) across 12 districts, 8 departments, Hindi/English/Hinglish scripts, reopened chains, and ineffective closures.

## Phase 2: Core Intelligence Engines (P0)
- Add bilingual local NLP fallback in `server/nlpFallback.ts` so Hindi/English/Hinglish normalization, entity extraction, embeddings, and root-cause synthesis execute deterministically when `GEMINI_API_KEY` is absent, while prioritizing live `@google/genai` when configured.
- Implement `assessResolutionQuality()` and `analyzeResolutionQualityBatch()` in `server/intelligenceEngine.ts` (Module 6).
- Upgrade cluster root-cause objects with observed facts, AI patterns, hypotheses, confidence levels, alternative explanations, missing evidence, verification steps, and officer verification audit history (Modules 5 & 11).

## Phase 3: Operational Modules & APIs (P1)
- Expand `server.ts` routes for auth/users, resolution-quality review, cluster officer verification, extended intervention lifecycle, CSV/JSON batch dataset ingestion, configurable service taxonomy CRUD, audit logs, analytics/evaluation, and CSV report exports.

## Phase 4: Crystal-Clear Glassmorphism UI & Landing Page (P0/P1)
- Rebuild `LandingPage.tsx` to match the exact visual specification: golden-hour MP Sanchi Stupa atmospheric backdrop, crystal-clear glassmorphism cards, interactive dashboard preview, 6 Key Features, 5-step How It Works pipeline, Expected Impact & Target Users, and bottom CTA banner.
- Upgrade `LoginPage.tsx` with real server-backed authentication + role-based demo sign-in.
- Enhance `App.tsx`, `CommandCenterView.tsx`, `ComplaintExplorerView.tsx` (sorting, pagination, resolution history), `ClustersView.tsx` (officer verification), `InterventionsView.tsx` (full lifecycle), plus add `ResolutionQualityView.tsx`, `AnalyticsReportsView.tsx`, `DatasetIngestionView.tsx`, `TaxonomyView.tsx`, and `GovernanceAuditView.tsx`.

## Phase 5: Testing, Verification & Audit Reports (P2)
- Write comprehensive `node:test` unit + API integration + RBAC security tests.
- Run build (`compile_applet`), typecheck (`lint_applet`), unit/API tests, latency benchmarks, and Playwright browser verification across landing, login, and workspace workflows.
- Produce final `TESTING_REPORT.md`, `PERFORMANCE_REPORT.md`, `CODE_QUALITY_REPORT.md`, `ACCESSIBILITY_AUDIT.md`, `PROBLEM_STATEMENT_ALIGNMENT.md`, and update `DEVELOPMENT_STATUS.md` and `REQUIREMENTS_TRACEABILITY.md`.
