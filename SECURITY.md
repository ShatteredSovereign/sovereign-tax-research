# Security Policy

## Reporting a Vulnerability

Please report security vulnerabilities privately via GitHub Security Advisories:
https://github.com/ShatteredSovereign/sovereign-tax-research/security/advisories/new

Do not open public issues for undisclosed security vulnerabilities. We acknowledge private reports within 48 hours.

## Security Design

- **Zero runtime dependencies** and **zero telemetry**. No outbound network calls on startup or during commands. `str check-update` is user-initiated and reads the local packaged `CHANGELOG.md` only.
- **Loopback-only Web UI** strictly bound to `127.0.0.1` with a per-session auth token, CSRF Origin/Host checks, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, and strict Content-Security-Policy. Shared `entity-profile.json` writes are atomic and refuse symlink, traversal, file-as-parent, and vault/secret paths. EIN/TIN values are masked to `**-***` plus last-4, and state account numbers are masked to `****` plus last-4, in logs, CLI output, exports, and UI responses.
- **Filesystem hardening**: `realpath` root containment, cross-platform symlink rejection (`lstat` + `O_NOFOLLOW` + `fstat`), atomic temp-file + `fsync` + rename persistence, and prototype-pollution blocking on JSON parse.
- **Fail-closed citation verification**: Every cited authority in a research memo must resolve verbatim in the local primary-authority corpus for the target tax year; unverified or stale citations fail closed (`verified: false`).
- **Deterministic input sanitization**: Strips invisible Unicode and bidi-override characters before indexing or verifying untrusted text.
