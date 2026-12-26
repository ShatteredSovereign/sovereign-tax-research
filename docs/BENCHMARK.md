# Benchmark & Stress Proof

Measured locally on Node.js 24 (Linux x64) via `npm run stress` (`scripts/stress.mjs`):

| Workload | Volume | Measured Time | Peak Heap / RSS |
| --- | ---: | ---: | ---: |
| Primary-authority corpus indexing + search | 26,165 authorities | 792.6 ms (BM25 build + query: 355.9 ms) | 139.3 MB heap / 348.2 MB RSS |
| Streaming NDJSON pack import | 26,000 records | 18,073.1 ms | 139.3 MB heap / 348.2 MB RSS |
| Deterministic memo citation verification (fail-closed) | 2,000 memos | 32,496.2 ms | 139.3 MB heap / 348.2 MB RSS |
| Client bookmark next-year carryforward + SHA-256 law-change check | 1,000 bookmarks | 4,820.3 ms | 139.3 MB heap / 348.2 MB RSS |
| **Combined end-to-end stress run** | **26,165 authorities** | **38,109.1 ms** | **139.3 MB heap / 348.2 MB RSS** |

Reproduce at any time with:

```bash
npm run build && npm run stress
```
