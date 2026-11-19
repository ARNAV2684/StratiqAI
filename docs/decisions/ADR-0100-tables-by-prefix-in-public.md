# ADR-0100 · Tables by prefix in `public`, including billing

- **Plan ID:** S3 (stabilization ST3.C.4)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST3)
- **Date:** 19 Nov 2026
- **Decide by / confirmed in:** ST3, before S4 builds the billing tables

## Context

The plan's architecture section speaks of a separate `billing` schema for StratiqAI's own billing (L7: the two Stripes never mix). During S1, the overnight run instead put every area's tables in `public`, with a prefix per area: `billing_`, `raw_`, `qb_`, `stripe_`, `engine_`, `ai_`. Supabase's API serves only the schemas switched on in the dashboard, so a schema per area means a dashboard change on every project, or a direct database connection from the server. The docs disagreed with each other. On 19 Nov 2026 Arnav was asked to choose.

## Decision

- Tables stay in `public`, with a prefix per area. StratiqAI's own billing tables are `billing_*`.
- `billing_*` tables get row-level security and **no grants to signed-in or signed-out API roles**. Only the server's billing code, using its own key, reads and writes them.
- Code separation stays where it is: `packages/billing` versus the data connectors, with the import walls in `pnpm lint`. There are also separate env vars (`STRIPE_BILLING_*` / `STRIPE_DATA_*`) and separate webhook routes.

## Why

- There is no dashboard change on the local, staging or production projects.
- For billing, the strongest wall is "no client access at all". That's just as strong in `public` as in its own schema.

## Consequences

- S4's billing migrations follow this. The RLS check (`pnpm db:check-rls`) and a pgTAP test prove the tables have no client grants.
- The onboarding spec's mention of a "`billing` schema" now means the `billing_*` tables.
