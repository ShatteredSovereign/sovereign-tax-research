# Contributing to sovereign-tax-research

Every pull request — from maintainers, agents, and outside contributors alike — must pass the exact same automated quality bar with zero bypass actors:

```bash
npm run verify
npm run stress
npx -y sovereign-repo-standard@0.6.4 pr-gate . --strict
npx -y sovereign-repo-guardrails@0.4.2 secrets --all
```

## Coding Standards

- Zero runtime dependencies and zero telemetry.
- Strict TypeScript (`strict: true`, zero `any`, explicit named exports).
- Flat, cohesive functions (`complexity <= 8`, `max-depth <= 3`, `max-params <= 4`).
- Minimum 95% line / 90% branch / 95% function coverage with adversarial fault-injection tests.
