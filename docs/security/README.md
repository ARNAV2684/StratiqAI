# Security

Threat model, RLS matrix, roles, SOC 2 checklist, data handling and subprocessors.

Back to the [docs index](../README.md).

## Contents

- [roles.md](roles.md): who can do what, for each client and staff role, and where each rule is tested (S3.6.3).
- [dependencies.md](dependencies.md): the dependency audit in CI, Dependabot, and the overrides in place (SEC1.E).
- [monitoring.md](monitoring.md): what reaches Sentry: scrubbed messages and tags, never amounts, emails or keys (SEC1.F).
- [Nova's trick-attack set](../ai/safety.md#the-trick-attack-set-sec5a): words planted in the books or in Stripe never steer Nova (SEC5.A).
