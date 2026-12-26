# Benchmark & Stress Proof

Measured locally on Node.js 24 (Linux x64) via `npm run stress` (`scripts/stress.mjs`):

| Workload | Volume | Measured Time | Peak Heap / RSS |
| --- | ---: | ---: | ---: |
| Primary-authority corpus indexing + search | 26,165 authorities | 807.0 ms (BM25 build + query: 369.2 ms) | 151.1 MB heap / 361.3 MB RSS |
| Streaming NDJSON pack import | 26,000 records | 790.5 ms | 151.1 MB heap / 361.3 MB RSS |
| Deterministic memo citation verification (fail-closed) | 2,000 memos | 16,072.2 ms | 151.1 MB heap / 361.3 MB RSS |
| Client bookmark next-year carryforward + SHA-256 law-change check | 1,000 bookmarks | 5,085.3 ms | 151.1 MB heap / 361.3 MB RSS |
| **Combined end-to-end stress run** | **26,165 authorities** | **21,964.5 ms** | **151.1 MB heap / 361.3 MB RSS** |

Reproduce at any time with:

```bash
npm run build && npm run stress
```
