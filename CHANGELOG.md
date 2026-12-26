# Changelog

## Unreleased

- P0 corpus remediation (`CPA REVIEW ITEM`): corrected *Cohan v. Commissioner* to `39 F.2d 540 (2d Cir. 1930)`; tagged Rev. Proc. 2024-40 to TY2025 and added Rev. Proc. 2025-32 for TY2026; expanded the built-in seed to multi-paragraph reference summaries for TY2022-TY2026, including core IRC/regs, IRS pubs, Circular 230, landmark cases, Louisiana, and DC. FASB ASC, AICPA AU-C/AR-C, and GASB ship as a metadata-only citation index; copyrighted standard text is not bundled.
- Temporal scope (`standing` / `tax_year` / `range`) replaces exact `taxYear` equality in citation lookup, search, form-line lookup, bookmarks, and carryforward. Standing records ignore snapshot placeholder `effectiveFrom` dates. Existing `corpus.json` v1 installs migrate in place, keep legacy records and SHA-256 hashes, and merge missing built-in seed records by `id`, including Rev. Proc. 2025-32.
- IRS Publications are classified and displayed as non-binding administrative guidance, distinct from binding IRC sections and Treasury Regulations.
- Pack builder streams OLRC USLM Title 26 (~55.9 MB) and eCFR Title 26 (~87.8 MB) XML from `https://uscode.house.gov/download.html` and writes Spec B directory packs. Runtime persistence uses Node 24 `node:sqlite` FTS5 with BM25 fallback. Bulk SQLite writes run in one `BEGIN IMMEDIATE` transaction with WAL and `synchronous=NORMAL` so Windows NTFS imports do not fsync per row.
- Displayed TY2025/TY2026 statutory figures are sourced from the Finance statutory truth pack because OBBBA modified TY2025 amounts after Rev. Proc. 2024-40.
- Citation extractor/normalizer now recognizes regular Tax Court, F.2d/F.3d/F.4th/U.S., Notice, PLR, CCA, TAM, Circular 230, ASC, AU-C, AR-C, DC Code hyphenated sections, and general state statute cites. The fail-closed verifier reports citator status and multi-year tax-year diagnostics.
- Streaming NDJSON/XML pack import with finite-guarded caps, plus an offline `str build-pack` pipeline for OLRC USLM Title 26, eCFR 26 CFR, and structured bundles, writing SHA-256-verified NDJSON packs.
- Search adds deterministic tax synonym expansion, highlighted excerpts, and a checksum-verified persistent BM25 index cache.
- Added the `str feedback` CLI command, printing the repository, new-issue, and star links as JSON, matching the `sovereign-eforms` feedback command shape. It is listed in `str --help` and never creates a data directory.
- Zero-PII Support Info: `support-info [--json] [--license-file <path> --public-key-file <path>]` prints app, exact package version, short build SHA, tax/rules pack version, entitlement tier, license type, entitled-through date, and OS/arch/Node only. The local Web UI gains a collapsed **Support Info** panel with **Copy Support Info** and an `mailto:support@infinitesystems.org` link carrying only that header. No telemetry, no network calls.
- Offline Ed25519 license entitlement support (`src/support/licensing.ts`): verifies `SOV1.<payload>.<signature>` keys and reads `license_type`, `entitled_through`, and `snapshot_branch`; `isVersionEntitled(releaseDate, releaseSemver, entitlement)` allows releases dated on or before `entitled_through` plus critical patches on the same `major.minor` branch. The account email inside a signed key is never copied into Support Info.

## 0.1.0 — 2026-12-26

- Initial release of `sovereign-tax-research` (`sovereign.tax-research.v1` / `sovereign.module.v1`).
- Built-in public-domain federal & Louisiana primary-authority seed corpus, BM25 + citation-normalized search, form-line lookup, and offline JSON/XML corpus pack importer.
- Fail-closed deterministic memo citation verifier.
- Multi-partner ownership chain, 3-layer position resolution, Partner-Transfer Conflict Detection, threaded staff counter-citations, immutable supersede history, and stale open-return alerts.
- Client-pinned bookmarks, next-year carryforward with SHA-256 law-change alerts, and IRC §6694 audit-defense workpaper export.
- Loopback-only Flagship Web UI (Dark Obsidian default + Crisp Paper-Light toggle, `Ctrl+K` quick jump, Replay Tutorial) and standalone `str` CLI.
