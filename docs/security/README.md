# Security

Threat model, RLS matrix, roles, SOC 2 checklist, data handling and subprocessors.

Back to the [docs index](../README.md).

## Contents

- [roles.md](roles.md): who can do what, for each client and staff role, and where each rule is tested (S3.6.3).
- [server-key.md](server-key.md): the server's own database key: the one check before it, and the list of files that may use it (SEC4.B).
- [dependencies.md](dependencies.md): the dependency audit in CI, Dependabot, and the overrides in place (SEC1.E).
- [monitoring.md](monitoring.md): what reaches Sentry: scrubbed messages and tags, never amounts, emails or keys (SEC1.F).
- [ai-data-flow.md](ai-data-flow.md): what is sent to Anthropic and ElevenLabs, and what is never sent (SEC5.B).
- [Deleting a company's data](../runbooks/delete-a-company.md): the steps, what we keep and when backups expire (SEC5.C).
- [Incidents](../runbooks/incidents.md) and [replacing a key](../runbooks/rotate-keys.md): the steps for a bad day (SEC5.D).
- [Security alerts](../runbooks/alerts.md): what emails us, whom, and what to do (SEC5.E).
- [Nova's trick-attack set](../ai/safety.md#the-trick-attack-set-sec5a): words planted in the books or in Stripe never steer Nova (SEC5.A).
