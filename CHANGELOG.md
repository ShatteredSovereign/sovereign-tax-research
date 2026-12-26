# Changelog

## Unreleased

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
