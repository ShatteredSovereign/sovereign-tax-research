# Security Policy

## Reporting a Vulnerability

Please report security vulnerabilities privately via GitHub Security Advisories:
https://github.com/ShatteredSovereign/sovereign-tax-research/security/advisories/new

Do not open public issues for undisclosed security vulnerabilities. We acknowledge private reports within 48 hours.

## Security Design

- **Zero runtime dependencies** and **zero telemetry**. No outbound network calls on startup or during commands. `str check-update` is user-initiated and reads the local packaged `CHANGELOG.md` only.
- **Loopback-only Web UI** strictly bound to `127.0.0.1` with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and strict Content-Security-Policy.
- **Filesystem hardening**: `realpath` root containment, cross-platform symlink rejection (`lstat` + `O_NOFOLLOW` + `fstat`), atomic temp-file + `fsync` + rename persistence, and prototype-pollution blocking on JSON parse.
- **Fail-closed citation verification**: Every cited authority in a research memo must resolve verbatim in the local primary-authority corpus for the target tax year; unverified or stale citations fail closed (`verified: false`).
- **Deterministic input sanitization**: Strips invisible Unicode and bidi-override characters before indexing or verifying untrusted text.
