# Problem Statement Alignment — Samadhan AI

**Problem Statement:** Grievance Root-Cause Intelligence and Repeat-Complaint Prevention (*"Turning Public Complaints into Smarter Solutions."*).

## 1. Beyond Reactive Ticket Logging
Instead of merely registering, forwarding, and closing complaints one by one, Samadhan AI operationalizes a 3-stage closed-loop intelligence pipeline tailored to Madhya Pradesh CM Helpline 181 workflows:
1. **Multilingual Pattern & Repeat Detection**: Understands Hindi (Devanagari), English, and code-mixed Hinglish complaints (`server/geminiService.ts` + `server/nlpFallback.ts`), detects semantic duplicates across languages, and exposes shared location, service, and temporal relationships.
2. **Resolution-Quality Intelligence (`ResolutionQualityView`)**: Correlates departmental closure notes, missing field inspection evidence, reopening history, and post-closure similar complaints within 14 days to flag *Potentially Ineffective* and *Unverified* closures.
3. **Explainable Root-Cause Hypotheses & Officer Verification (`ClustersView`)**: Separates *Observed Facts* from *AI-Detected Correlation Patterns* and *AI Root-Cause Hypotheses*—displaying confidence rationale, alternative explanations, missing evidence, and verification steps—requiring explicit human officer confirmation before an AI hypothesis becomes an administrative finding.
4. **Preventive Intervention Lifecycle & Impact Measurement (`InterventionsView`)**: Tracks preventive engineering/administrative actions across 11 lifecycle states (`Identified` &rarr; `Awaiting Review` &rarr; `Approved` &rarr; ... &rarr; `Completed` &rarr; `Monitoring` &rarr; `Verified` / `Reopened`) and compares baseline vs. post-intervention weekly complaint volumes.

## 2. Scope & Data Transparency Disclaimer
- **Demonstration Corpus**: All 520 baseline records, historical closure notes, and pilot evaluation metrics are synthetic **DEMO DATA** created to model Madhya Pradesh CM Helpline 181 service delivery scenarios across 12 districts.
- **No Unverified Official Integration Claims**: The platform includes dataset batch ingestion (CSV/JSON) and shadow-mode validation trackers (`AnalyticsReportsView`) to support safe departmental pilots without claiming live production integration with official state portals.
