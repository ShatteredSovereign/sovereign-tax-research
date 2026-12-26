# Benchmark & Stress Proof

Measured locally on Node.js 24 (Linux x64) via `npm run stress` (`scripts/stress.mjs`):

| Workload | Volume | Measured Time | Peak Heap |
| --- | ---: | ---: | ---: |
| Primary-authority corpus indexing + BM25 search | 5,018 authorities | 144.8 ms (BM25 build + query: 73.0 ms) | 21.1 MB |
| Deterministic memo citation verification (fail-closed) | 2,000 memos | 31.4 ms (~63,694 memos/sec) | 21.1 MB |
| Client bookmark next-year carryforward + SHA-256 law-change check | 1,000 bookmarks | 24.2 ms (~41,322 carryforwards/sec) | 21.1 MB |
| **Combined end-to-end stress run** | **8,018 operations** | **200.4 ms** | **21.1 MB** |

Reproduce at any time with:

```bash
npm run build && npm run benchmark
```
