# sovereign-tax-research

Standalone local-first CPA primary-authority tax research engine with deterministic citation verification, client-pinned bookmarks with next-year SHA-256 law-change alerts, multi-partner playbooks with threaded staff debate, and `sovereign.module.v1` bolt-in support for Grok Build and Sovereign Suite.

## Why It Exists

Small and mid-sized CPA firms pay thousands of dollars per seat each year for legacy tax research portals when ~85% of day-to-day research is fast primary-authority lookup, form-line cross-referencing, and tracking why a prior-year tax position was taken.

**Honest positioning:** `sovereign-tax-research` indexes 100% public-domain primary authority (IRC, Treasury Regulations, IRS Publications/Rulings/Procedures, Tax Court opinions, and state statutes/bulletins) and verifies citations deterministically. IRS Publications are labeled **non-binding administrative guidance**, distinct from binding IRC sections and Treasury Regulations. It does **not** reproduce copyrighted editorial commentary or replace specialist tax counsel on complex M&A or international restructurings.

## Capabilities

- **Versioned Public-Domain Primary-Authority Corpus & BM25 Search (`src/corpus/`)**: Built-in multi-year (TY2022-TY2026) federal, Circular 230, landmark-case, IRS Publication, Louisiana, and DC **reference summaries**, plus a **metadata-only** FASB ASC / AICPA AU-C/AR-C / GASB citation index (`CPA REVIEW ITEM`). IRS Publications carry the metadata label `Non-binding administrative guidance`; IRC sections and final Treasury Regulations carry `Binding primary authority`; proposed Treasury Regulations carry `Proposed regulation; not final.`; Supreme Court opinions carry `Binding nationwide`; Federal Circuit opinions carry `Binding in circuit`. Copyrighted standard text is not bundled; licensed users may import a local pack. Full official IRC and Treasury Regulation text is **not** bundled; firms import OLRC USLM Title 26 and eCFR 26 CFR packs built by `str build-pack`.
- **Deterministic Citation Verifier (`src/verifier/`)**: Parses citations from any draft memo or BYOK AI synthesis and verifies every citation verbatim against the local corpus for the target tax year. Hallucinated, stale, or missing citations **fail closed** (`verified: false`).
- **Multi-Partner Ownership Chain, Per-Partner Playbooks & Staff Debate (`src/positions/`)**: Three-layer resolution (`firm_mandatory` > `client_override` > `partner_playbook`), automatic Partner-Transfer Conflict Detection, threaded staff counter-citations with `needsReview` flags, immutable `supersede` history (never overwrites), and stale-guidance alerts on open returns.
- **Client-Pinned Research Bookmarks & Next-Year Carryforward (`src/bookmarks/`)**: Pin authorities directly to a client file with preparer notes, carry forward permanent positions with automatic SHA-256 law-change alerts, and export deterministic IRC §6694 audit-defense workpapers (Markdown + JSON + SHA-256).
- **Shared `entity-profile.json` (`sovereign.entity-profile.v1`)**: Read/write the Sovereign Suite workspace profile with canonical aliases, additive unknown-field preservation, symlink/traversal/file-as-parent/vault-path refusal, atomic temp-file + rename persistence, last-4 EIN/TIN and state-account masking, and `clientId`-scoped bookmarks and tax positions.
- **Hardened Loopback Web UI (`str ui`) + Standalone CLI (`str`)**: Binds strictly to `127.0.0.1`, ephemeral `--port 0` by default, per-session auth token, CSRF Origin/Host checks, `POST /api/shutdown`, Dark Obsidian default + Crisp Paper-Light toggle, 4-pointed Crown emblem, `Ctrl+K` quick jump, Replay Tutorial walkthrough, Entity Profile Setup, Tax Authority Search, Citation Verification, Position Memo workflows, and a local License & Updates panel. Zero runtime dependencies and zero telemetry.
- **Offline SOV1 license activation**: `str license status|activate|deactivate` verifies Ed25519 keys against the embedded Infinite Systems LLC public key (override with `--public-key-file` or `SOVEREIGN_LICENSE_PUBLIC_KEY`). Activation stores only the verified `SOV1...` token and non-PII claims in `license-activation.json`.

> **Source-Available for public code audit, math verification, and non-commercial evaluation.** This repository is part of Sovereign Suite, which is commercial software, not a free MIT npm package. For production or commercial use, get the official Sovereign Suite desktop installer and a license at https://infinitesystems.org.

## Quick Start

```bash
npm install
npm run verify
npx str init
npx str search --query "26 U.S.C. 179"
npx str verify-memo --text "Relying on IRC §179 and LA R.S. 47:32." --year 2026
npx str build-pack --source uslm --file title26.xml --out title26-pack --year 2026
npx str import-pack --file title26-pack
npx str ui --port 0 --no-open
npx str license status
npx str license activate SOV1...
npx str check-update --from 0.0.0 --to 0.1.0
npx str whats-new
```

## Security & Zero-Telemetry Guarantee

- Zero runtime dependencies (`package.json` has no `dependencies`).
- Zero background network calls; `str check-update` and `str whats-new` are strictly user-initiated and read local `CHANGELOG.md` only.
- Offline >90-day build-age hint prints only on interactive TTY `stderr` (never in CI, pipes, or `--json`).
- Loopback-only Web UI (`127.0.0.1`) with per-session auth, CSRF protection, strict security headers, atomic temp-file + `fsync` + rename persistence, symlink/traversal/vault-path rejection, last-4 EIN/TIN masking, and invisible-Unicode sanitization.

## Known Limits

- The built-in corpus is a curated set of **reference summaries** for open audit years TY2022-TY2026. It is not official statutory, regulatory, or opinion text. Statutory, rate, and regulatory items are tagged `CPA REVIEW ITEM`.
- Full Title 26 (IRC) and 26 CFR text requires downloading official OLRC USLM and eCFR XML and running `str build-pack`, then `str import-pack`. Download OLRC XML from `https://uscode.house.gov/download.html` (`download.shtml` returns 404). The pack builder streams Title 26 USLM (~55.9 MB) and eCFR Title 26 (~87.8 MB) XML and writes Spec B directory packs (chunked NDJSON + manifest) or a single NDJSON file. The importer streams NDJSON/JSONL, XML, and directory packs; checksum failures import zero records.
- Requires Node.js `>=22.12.0`. Persistence uses `node:sqlite` with FTS5 when available, and falls back to JSON + BM25 otherwise. Existing `corpus.json` v1 installs are migrated; unmodified legacy Cohan and Rev. Proc. 2024-40 seed records are replaced, remaining legacy records and their SHA-256 hashes are kept, missing built-in seed records are merged by `id` (including Rev. Proc. 2025-32), and the v1 file is retained as `corpus.v1.json.bak`.
- Displayed TY2025/TY2026 statutory dollar amounts come from the Finance statutory truth pack. OBBBA (P.L. 119-21) modified TY2025 amounts after Rev. Proc. 2024-40. CPA REVIEW ITEM.
- Citation extraction covers IRC, Treasury Regulations, Rev. Rul./Proc., Notices, PLR/CCA/TAM, Circular 230, Tax Court and reporter cites, ASC/AU-C/AR-C, Louisiana, DC Code, and general state statute patterns. Citator flags (`modified`, `superseded`, `obsoleted`, `sunset_scheduled`) are research aids, not a commercial citator.

## Part of Infinite Systems

This repository is the public, source-available source for Sovereign Tax Research, a desktop-first tax research module with **BYOK AI**. You bring your own API key if you want model help. Citation search and verification still run from the local corpus.

- [Desktop product page](https://infinitesystems.org/products/tax-research)
- [Live interactive browser sandbox](https://infinitesystems.org/demo/tax-research) (no signup required)
- [Full CPA workflow sandbox](https://infinitesystems.org/demo/cpa-workflow)
- [Scale x Module pricing](https://infinitesystems.org/pricing)
- [Companion open-source packages](https://infinitesystems.org/open-source)

## License

**Source-Available (Infinite Systems Commercial License)** — public and auditable for inspection and math verification; production/commercial use requires a Sovereign Suite license from https://infinitesystems.org.

Copyright (c) 2026 Infinite Systems, LLC. See [LICENSE](LICENSE).