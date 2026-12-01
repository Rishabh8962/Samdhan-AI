# Technical Audit — Samadhan AI

**Audit Date:** 2026-11-30  
**Repository Baseline:** Express + TypeScript (`server.ts`), Vite + React 19 SPA (`src/`), `@google/genai`, `@vis.gl/react-google-maps`, Recharts, Zod.

---

## 1. Existing Architecture Inventory

| Area | Files Inspected | Current Implementation | Classification |
|---|---|---|---|
| Entry & Server | `server.ts`, `package.json`, `vite.config.ts` | Express server mounting Vite dev middleware on port 3000 (`0.0.0.0`) with static `dist/` fallback in production. | **1. Fully functional** |
| Data Store | `server/store.ts`, `server/seedData.ts` | In-memory cache backed by `data/samadhan-store.json` with 30 seeded complaints, 6 clusters, 4 interventions. | **2. Partially functional** (lacks users, roles, taxonomy, audit logs, import jobs, resolution quality records; small 30-row seed) |
| Intelligence Engine | `server/intelligenceEngine.ts` | PII masking, cosine similarity, bilingual concept tags, Z-score anomaly math, dashboard aggregation, filtering. | **2. Partially functional** (lacks resolution-quality assessment, duplicate/relationship explanation graph, dataset CSV parser) |
| Multilingual NLP & Gemini | `server/geminiService.ts` | Uses `@google/genai` (`gemini-4-hydrogen` + `gemini-embedding-2`) for complaint analysis and cluster synthesis. | **2. Partially functional** (fails with 502 if `GEMINI_API_KEY` is absent; no local bilingual fallback) |
| Landing Page | `src/components/LandingPage.tsx` | Basic slate/blue landing page with workflow and bento cards. | **2. Partially functional** (does not match target crystal-clear glassmorphism design & section structure) |
| Authentication & RBAC | `src/components/LoginPage.tsx`, `src/App.tsx` | Client-side role preset switcher with `setTimeout` simulation; no backend auth, password hashing, or RBAC enforcement. | **4. Hardcoded or simulated** |
| Command Center | `src/components/CommandCenterView.tsx`, `src/components/MadhyaPradeshMap.tsx` | 10 KPIs, filters, Google Maps MP district/problem pins, Recharts trend & department charts, alerts. | **1. Fully functional** (needs resolution-quality & verified root-cause KPIs + pagination/export links) |
| Complaint Explorer | `src/components/ComplaintExplorerView.tsx` | Keyword & semantic search, filters, detail slide-over, live ingest modal. | **2. Partially functional** (missing sorting, pagination, resolution-quality panel, reopening history) |
| Root-Cause Clusters | `src/components/ClustersView.tsx` | Cluster list, Gemini root-cause synthesis, weekly bar chart, promote-to-intervention form. | **2. Partially functional** (missing officer verification workflow, confidence/alternatives/missing evidence, fact vs hypothesis separation) |
| Interventions | `src/components/InterventionsView.tsx` | Status tabs, field notes, Approve/Dismiss/Complete transitions, Before vs After chart. | **2. Partially functional** (missing extended lifecycle states: Approved, Under Investigation, Action Planned, Monitoring, Verified, Reopened, Rejected) |
| Resolution Quality Engine | — | Not present. | **6. Missing** |
| Configurable Taxonomy | — | Hardcoded arrays in `geminiService.ts`. | **6. Missing** |
| Dataset Ingestion (CSV/JSON) | — | Single-record modal only; no batch dataset upload, column mapping, validation, or import reports. | **6. Missing** |
| Analytics, Pilot & Exports | — | No AI evaluation panel, shadow-mode pilot tracker, or CSV/PDF report exports. | **6. Missing** |
| Security & Audit Logs | — | Client PII masking only; no RBAC middleware, rate limiting, or audit logs. | **6. Missing** |

---

## 2. Key Technical Debt & Risks Identified

1. **Simulated Auth Vulnerability**: `LoginPage.tsx` grants session state purely in React state without server verification or permission checks on `/api/*`.
2. **Hardcoded Taxonomy**: Allowed departments and categories are duplicated across `geminiService.ts` and `seedData.ts`.
3. **API Key Dependency**: `POST /api/complaints`, `POST /api/complaints/semantic-search`, and `POST /api/clusters/:id/analyze-root-cause` fail completely when `GEMINI_API_KEY` is unset.
4. **No Resolution-Quality Signal**: Closed complaints (`Resolved`) lack closure timestamps, resolution descriptions, and post-closure recurrence detection.
5. **Missing API & Security Tests**: Only 7 unit tests exist in `server/intelligenceEngine.test.ts`; no HTTP API integration, RBAC, or dataset ingestion tests exist.
6. **Dataset Scale**: Only 30 complaints exist in seed data, insufficient for testing pagination, sorting, and performance benchmarks at 500+ records.
