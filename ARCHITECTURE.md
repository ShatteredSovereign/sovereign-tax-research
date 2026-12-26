# Architecture — sovereign-tax-research

`sovereign-tax-research` follows a strict layered architecture with zero runtime dependencies and zero circular imports:

1. **`src/core/`** — Pure error types (`TaxResearchError`), deterministic SHA-256 canonical hashing, invisible-Unicode sanitization (FM-012), finite numeric/date validation (FM-029), and atomic symlink-safe filesystem persistence (`fs-atomic.ts`, FM-006/FM-008/FM-014/FM-031).
2. **`src/module-contract/`** — `sovereign.module.v1` / `sovereign.tax-research.v1` bolt-in manifest, per-module interactive onboarding tutorial steps, non-destructive storage path resolver, and fail-closed seat RBAC (`ReadonlyMap`, FM-026).
3. **`src/corpus/`** — Versioned public-domain primary-authority records, linear-time tax citation normalizer, deterministic BM25 index + form-line lookup, built-in federal/Louisiana seed corpus, and offline JSON/XML pack importer.
4. **`src/verifier/`** — Linear-time ReDoS-safe citation extractor (FM-013) and fail-closed `verifyMemoCitations` engine (FM-020).
5. **`src/positions/`** — Three-layer position resolution (`firm_mandatory` > `client_override` > `partner_playbook`), Partner-Transfer Conflict Detection, threaded staff replies with counter-citations, immutable supersede history, and stale open-return alerts.
6. **`src/bookmarks/`** — Client-pinned research bookmarks, next-year carryforward with SHA-256 law-change alerts, and deterministic IRC §6694 audit-defense workpaper export.
7. **`src/ui/` & `src/cli/`** — Loopback-only (`127.0.0.1`) Flagship Web UI (Dark Obsidian default + Crisp Paper-Light toggle, 4-pointed Crown SVG emblem, `Ctrl+K` quick jump, Replay Tutorial) and standalone `str` CLI.
