# Testing Strategy — Samadhan AI

## 1. Objectives
Verify correctness, multilingual intelligence fidelity, security/RBAC enforcement, data integrity, and UI responsiveness across all core acceptance scenarios (Scenarios 1–8) using real executed checks.

## 2. Test Layers

1. **Deterministic Unit Tests (`server/intelligenceEngine.test.ts`)**
   - Runner: `npx tsx --test` (`node:test` + `node:assert/strict`)
   - Coverage targets:
     - PII masking (phone, Aadhaar, email)
     - Multilingual concept extraction & cross-lingual similarity (Hindi, English, Hinglish)
     - Z-score surge anomaly detection
     - Resolution-quality scoring & ineffective closure detection
     - Dashboard KPI & district hotspot aggregation
     - CSV parser, column mapping validation, and duplicate detection
     - Password hashing (`scrypt`) & HMAC token verification

2. **API Integration & Security Tests (`server/api.test.ts`)**
   - Starts an isolated test Express app instance and verifies:
     - Scenario 1: Multilingual Hindi/English/Hinglish ingestion & clustering
     - Scenario 2: Post-closure ineffective resolution detection & officer review
     - Scenario 3: District surge anomaly alert generation
     - Scenario 4: Officer root-cause verification + audit trail
     - Scenario 5: Preventive intervention lifecycle & before-vs-after impact calculation
     - Scenario 6: CSV dataset ingestion + validation + PII masking
     - Scenario 7: Unauthenticated `401` and `Auditor` `403` access denial + security audit log creation

3. **Build & Type Checking**
   - `npm run lint` (`tsc --noEmit`)
   - `npm run build` (`vite build`)

4. **End-to-End Browser & Accessibility Verification (`playwright-cli`)**
   - Verify Landing Page visual fidelity, crystal-clear glassmorphism layout, interactive overview/preview, Officer Login, Command Center filters/charts, Explorer pagination/detail drawer, Root-Cause Verification, Resolution Quality, Interventions, Dataset Ingestion, and keyboard focus navigation.
