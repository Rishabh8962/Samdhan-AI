# Performance Report — Samadhan AI

## 1. Measured Corpus & Benchmark Environment
- **Active Corpus Size**: 520+ bilingual grievance records (30 flagship records + 490 deterministic synthetic Madhya Pradesh complaints across 12 districts and 7 departments).
- **Pagination & Payload Boundedness**:
  - `GET /api/complaints` enforces server-side pagination (`pageSize` default 25, UI page size 20, max 100) and strips dense vector `embedding` arrays from list and detail HTTP responses.
  - `GET /api/dashboard` caps live map pins (`problemLocations`) at the top 60 active hotspots so Google Maps marker rendering stays responsive.
  - `GET /api/resolution-quality` caps returned table items cleanly while computing exact summary statistics over all closed/reopened records.

## 2. Measured Endpoint Latencies (5-Run Benchmark over 520-Record Corpus)
| Endpoint | Average Latency (ms) | Max Latency (ms) | Notes |
| --- | --- | --- | --- |
| `GET /api/dashboard` | 52.7 ms | 143.8 ms | Includes Z-score anomalies, 12-district rollup, daily trends, and alerts |
| `GET /api/complaints?page=1&pageSize=20` | 7.0 ms | 9.4 ms | Server-side filtering, sorting, and pagination |
| `GET /api/clusters` | 1.7 ms | 2.0 ms | Cluster summary retrieval |
| `GET /api/resolution-quality` | 16.5 ms | 27.0 ms | Evaluates all 261 closed/reopened records in corpus |
| `GET /api/analytics` | 13.4 ms | 18.3 ms | Operational + AI metrics + pilot tracker |
| `GET /api/taxonomy` | 51.6 ms | 212.3 ms (cold load) | Hierarchical taxonomy retrieval |

## 3. Memory & Cold-Start Hygiene
- In-memory database caching (`memoryCache`) in `server/store.ts` eliminates repeated JSON parsing on read endpoints while persisting mutations atomically to disk.
- Vector embeddings are pre-normalized and never serialized in list responses.
