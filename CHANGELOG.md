# Changelog

All notable changes to `sovereign-tax-research` are documented here.

The format is based on Keep a Changelog, and this project adheres to Semantic Versioning.

## [Unreleased]

### Features

- Embed the Infinite Systems LLC production Ed25519 license public key and add zero-config offline `str license status|activate|deactivate` plus a CSRF-protected local License & Updates panel. Activation persists a PII-free `license-activation.json` record and never phones home.
- Add shared Sovereign Suite `entity-profile.json` (`sovereign.entity-profile.v1`) read/write with canonical aliases, additive unknown-field preservation, safe path containment, atomic writes, last-4 EIN/TIN and state-account masking, and `clientId` scoping for bookmarks and tax positions.
- Harden `str ui` as a detached loopback server on `127.0.0.1` with ephemeral `--port 0`, `--no-open`, per-session auth tokens, CSRF protection, strict security headers, `POST /api/shutdown`, and interactive Entity Profile, Search, Citation Verification, and Position Memo workflows.
- Add a Keep a Changelog parser and multi-version delta aggregator so `str check-update --from <ver> --to <ver>` prints every Features, Bug fixes, and Tax-law updates note between two releases.
- Add strictly user-initiated offline `str check-update [--from <ver>] [--to <ver>] [--json] [--changelog <path>]` that reads the local or packaged `CHANGELOG.md` and never opens a network connection.
- Add dismissible first-launch `str whats-new [--dismiss] [--state <path>] [--json]` that records the last-seen version in a local state file and suppresses notes after dismiss.
- Fail closed on unknown CLI flags, missing option values, invalid option values, and trailing arguments after `--help` / `--version` with exit code 2 and a clean stderr message.
- Classify Supreme Court opinions as binding nationwide and Federal Circuit opinions as binding in circuit.

### Bug fixes

- Honor a fresh `?token=` on the loopback UI even when the browser still holds a stale `str_session` cookie from a previous `str ui` run. A matching token overwrites the HttpOnly cookie and redirects to `/`; a stale cookie alone still returns 401.
- Refuse What's New state and changelog paths that contain NUL bytes, encoded traversal (`%2e%2e`), vault directory segments, or symlink escapes, while still allowing ancestor OS symlinks such as macOS `/var` -> `/private/var`.
- Stop `str check-update` from querying the npm registry. Update notes now come only from local changelog data.
- Fail closed when a cited IRC subsection is not an exact corpus record and is not listed on the parent record, so fabricated cites such as `IRC §179(z)(99)` no longer verify as verbatim.
- Preserve `Prop.` / `Proposed` prefixes on Treasury Regulations and label those cites `Proposed regulation; not final.`

### Tax-law updates

- Add seed coverage and TY2025/TY2026 figures for IRC §§24, 151(d)(5)(C), 168(k), 179, 280F, 3121, 6041, 6041A, and 6050W, plus Louisiana sales tax (`LA R.S. 47:302` / `47:306`) and withholding (`LA R.S. 47:112`) (**CPA REVIEW ITEM**).

## [0.2.0] - 2026-12-27

- Clean Alpha release. Includes the Wave 1-3 fresh-buyer fixes: a stale session cookie no longer locks out the UI after a restart.

## [0.1.0] - 2026-12-26

### Features

- Initial release of `sovereign-tax-research` (`sovereign.tax-research.v1` / `sovereign.module.v1`).
- Built-in public-domain federal and Louisiana primary-authority seed corpus, BM25 plus citation-normalized search, form-line lookup, and offline JSON/XML corpus pack importer.
- Fail-closed deterministic memo citation verifier.
- Multi-partner ownership chain, 3-layer position resolution, Partner-Transfer Conflict Detection, threaded staff counter-citations, immutable supersede history, and stale open-return alerts.
- Client-pinned bookmarks, next-year carryforward with SHA-256 law-change alerts, and IRC §6694 audit-defense workpaper export.
- Loopback-only Flagship Web UI (Dark Obsidian default plus Crisp Paper-Light toggle, `Ctrl+K` quick jump, Replay Tutorial) and standalone `str` CLI.
- P0 corpus remediation (`CPA REVIEW ITEM`): expanded the built-in seed to multi-paragraph reference summaries for TY2022-TY2026, including core IRC/regs, IRS pubs, Circular 230, landmark cases, Louisiana, and DC. FASB ASC, AICPA AU-C/AR-C, and GASB ship as a metadata-only citation index; copyrighted standard text is not bundled.
- Temporal scope (`standing` / `tax_year` / `range`) replaces exact `taxYear` equality in citation lookup, search, form-line lookup, bookmarks, and carryforward. Standing records ignore snapshot placeholder `effectiveFrom` dates. Existing `corpus.json` v1 installs migrate in place, keep legacy records and SHA-256 hashes, and merge missing built-in seed records by `id`.
- IRS Publications are classified and displayed as non-binding administrative guidance, distinct from binding IRC sections and Treasury Regulations.
- Pack builder streams OLRC USLM Title 26 (~55.9 MB) and eCFR Title 26 (~87.8 MB) XML from `https://uscode.house.gov/download.html` and writes Spec B directory packs. Runtime persistence uses Node 24 `node:sqlite` FTS5 with BM25 fallback. Bulk SQLite writes run in one `BEGIN IMMEDIATE` transaction with WAL and `synchronous=NORMAL` so Windows NTFS imports do not fsync per row.
- Citation extractor/normalizer now recognizes regular Tax Court, F.2d/F.3d/F.4th/U.S., Notice, PLR, CCA, TAM, Circular 230, ASC, AU-C, AR-C, DC Code hyphenated sections, and general state statute cites. The fail-closed verifier reports citator status and multi-year tax-year diagnostics.
- Streaming NDJSON/XML pack import with finite-guarded caps, plus an offline `str build-pack` pipeline for OLRC USLM Title 26, eCFR 26 CFR, and structured bundles, writing SHA-256-verified NDJSON packs.
- Search adds deterministic tax synonym expansion, highlighted excerpts, and a checksum-verified persistent BM25 index cache.
- Added the `str feedback` CLI command, printing the repository, new-issue, and star links as JSON, matching the `sovereign-eforms` feedback command shape. It is listed in `str --help` and never creates a data directory.
- Zero-PII Support Info: `support-info [--json] [--license-file <path> --public-key-file <path>]` prints app, exact package version, short build SHA, tax/rules pack version, entitlement tier, license type, entitled-through date, and OS/arch/Node only. The local Web UI gains a collapsed **Support Info** panel with **Copy Support Info** and an `mailto:support@infinitesystems.org` link carrying only that header. No telemetry, no network calls.
- Offline Ed25519 license entitlement support (`src/support/licensing.ts`): verifies `SOV1.<payload>.<signature>` keys and reads `license_type`, `entitled_through`, and `snapshot_branch`; `isVersionEntitled(releaseDate, releaseSemver, entitlement)` allows releases dated on or before `entitled_through` plus critical patches on the same `major.minor` branch. The account email inside a signed key is never copied into Support Info.

### Bug fixes

- Corrected *Cohan v. Commissioner* to `39 F.2d 540 (2d Cir. 1930)`.

### Tax-law updates

- Tagged Rev. Proc. 2024-40 to TY2025 and added Rev. Proc. 2025-32 for TY2026.
- Displayed TY2025/TY2026 statutory figures are sourced from the Finance statutory truth pack because OBBBA modified TY2025 amounts after Rev. Proc. 2024-40 (**CPA REVIEW ITEM**).
