# sovereign-tax-research

Standalone local-first CPA primary-authority tax research engine with deterministic citation verification, client-pinned bookmarks with next-year SHA-256 law-change alerts, multi-partner playbooks with threaded staff debate, and `sovereign.module.v1` bolt-in support for Grok Build and Sovereign Suite.

## Why It Exists

Small and mid-sized CPA firms pay thousands of dollars per seat each year for legacy tax research portals when ~85% of day-to-day research is fast primary-authority lookup, form-line cross-referencing, and tracking why a prior-year tax position was taken.

**Honest positioning:** `sovereign-tax-research` indexes 100% public-domain primary authority (IRC, Treasury Regulations, IRS Publications/Rulings/Procedures, Tax Court opinions, and state statutes/bulletins) and verifies citations deterministically. It does **not** reproduce copyrighted editorial commentary or replace specialist tax counsel on complex M&A or international restructurings.

## Capabilities

- **Versioned Public-Domain Primary-Authority Corpus & BM25 Search (`src/corpus/`)**: Built-in everyday federal & Louisiana seed corpus (IRC §162, §179, §199A, §280A, §460 Construction POC, §611/§613 Oil & Gas Depletion, §1031, §6694, §7216, Treas. Regs, Rev. Rul./Proc., Tax Court, LA R.S. 47:32 Act 11 3% flat tax & IT-540B residency) plus offline JSON/XML corpus pack import.
- **Deterministic Citation Verifier (`src/verifier/`)**: Parses citations from any draft memo or BYOK AI synthesis and verifies every citation verbatim against the local corpus for the target tax year. Hallucinated, stale, or missing citations **fail closed** (`verified: false`).
- **Multi-Partner Ownership Chain, Per-Partner Playbooks & Staff Debate (`src/positions/`)**: Three-layer resolution (`firm_mandatory` > `client_override` > `partner_playbook`), automatic Partner-Transfer Conflict Detection, threaded staff counter-citations with `needsReview` flags, immutable `supersede` history (never overwrites), and stale-guidance alerts on open returns.
- **Client-Pinned Research Bookmarks & Next-Year Carryforward (`src/bookmarks/`)**: Pin authorities directly to a client file with preparer notes, carry forward permanent positions with automatic SHA-256 law-change alerts, and export deterministic IRC §6694 audit-defense workpapers (Markdown + JSON + SHA-256).
- **Flagship Loopback Web UI + Standalone CLI (`str`)**: Dark Obsidian default + Crisp Paper-Light toggle, 4-pointed Crown emblem, `Ctrl+K` quick jump, Replay Tutorial walkthrough, zero runtime dependencies, and zero telemetry.

## Quick Start

```bash
npm install
npm run verify
npx str init
npx str search --query "26 U.S.C. 179"
npx str verify-memo --text "Relying on IRC §179 and LA R.S. 47:32." --year 2026
npx str ui --port 4318
```

## Security & Zero-Telemetry Guarantee

- Zero runtime dependencies (`package.json` has no `dependencies`).
- Zero background network calls; `str check-update` is strictly manual opt-in.
- Offline >90-day build-age hint prints only on interactive TTY `stderr` (never in CI, pipes, or `--json`).
- Loopback-only Web UI (`127.0.0.1`), atomic temp-file + `fsync` + rename persistence, symlink/traversal rejection, and invisible-Unicode sanitization.

## Known Limits

- Ships with a curated everyday CPA seed corpus; firms load full annual IRC/CFR/state packs offline via `str import-pack --file pack.(json|xml)`.
- Citation extraction covers standard federal IRC, Treasury Regulation, IRS Ruling/Procedure/Pub, Tax Court Memo, and Louisiana R.S./LDR patterns; uncommon state citation formats can be added to `src/corpus/normalize.ts` and `src/verifier/extract.ts`.

## Part of Infinite Systems

This repository is the MIT source for Sovereign Tax Research, a desktop-first tax research module with **BYOK AI**. You bring your own API key if you want model help. Citation search and verification still run from the local corpus.

- [Desktop product page](https://infinitesystems.org/products/tax-research)
- [Live interactive browser sandbox](https://infinitesystems.org/demo/tax-research) (no signup required)
- [Full CPA workflow sandbox](https://infinitesystems.org/demo/cpa-workflow)
- [Scale x Module pricing](https://infinitesystems.org/pricing)
- [Companion open-source packages](https://infinitesystems.org/open-source)

## License

MIT. Copyright (c) 2026 Tyler Tolbert / Infinite Systems LLC.
