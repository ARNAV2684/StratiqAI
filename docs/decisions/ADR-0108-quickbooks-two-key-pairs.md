# ADR-0108 · QuickBooks: both Intuit key pairs side by side, real companies behind a switch

- **Status:** Proposed. Built on Arnav's instruction of 17 Dec 2026 to build the QuickBooks one-click flow chunk by chunk on the recommended options ("If you have any questions, you ask the question and select the recommended option which you are suggesting, and build the flow"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 17 Dec 2026
- **Plan:** `master-plan\QUICKBOOKS-ONE-CLICK-PLAN.md`, chunk QB-A; blocks S0.2.5 and S7.6.3 (Intuit production)
- **Related:** [ADR-0071](ADR-0071-oauth-state-and-account-ids.md) (the signed `state`, the realm kept only as a fingerprint), ADR-0103 (the Stripe App, PR #509: the same "live behind a switch" idea)

## Context

"Connect to QuickBooks" has worked since S7 (29 Nov 2026), but only with the Intuit app's **development keys**, which reach only Intuit's sandbox companies. Real QuickBooks companies need the app's **production keys**: a second, separate pair that Intuit shows once it approves the app questionnaire.

Until now one switch, `INTUIT_ENVIRONMENT`, decided for the whole server which pair `INTUIT_CLIENT_ID` was. The sync took sandbox or production from it too (`deps.oauth.environment`), not from the connection. Turning on production would have pointed Sandbox Co, a sandbox connection, at Intuit's live host with the wrong keys and broken it. Arnav wants the live connection tested before production (17 Dec 2026), while Sandbox Co keeps working.

## Decision

1. **Two key pairs, side by side.** `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET` stay the development keys. `INTUIT_PROD_CLIENT_ID` and `INTUIT_PROD_CLIENT_SECRET` are the production keys. Each has its own webhook verifier token (`INTUIT_WEBHOOK_VERIFIER_TOKEN`, `INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN`); the webhook accepts a notification signed with either.
2. **One switch for real companies.** Production is used only while `INTUIT_ALLOW_PRODUCTION` is exactly `true` and its keys are set. With the switch off, no real company can connect and no real company is read (its sync is skipped and says why). Disconnecting is never blocked: revoking uses the connection's own keys whatever the switch says.
3. **Each connection keeps its environment.** The signed `state` names the environment the flow started in. The callback swaps the code with that same pair, and the `connections` row records it (the `environment` column, there since S7). Every later call for that connection (token refresh, reads, revoke) uses its own pair. A sandbox connection keeps working after production is turned on.
4. **Where "Connect to QuickBooks" goes.** `INTUIT_ENVIRONMENT=production` sends the button to a real company, anything else to the sandbox; `/api/connect/quickbooks/start?environment=sandbox|production` picks one for a single connect. The app refuses to start with `INTUIT_ENVIRONMENT=production` and no switch or no keys, and refuses production keys equal to the development ones.
5. **Production needs an HTTPS redirect.** Intuit accepts only HTTPS redirect addresses for production keys, so production stays off while `APP_URL` is not `https://`.
6. **Intuit calls are counted.** Every read is one of Intuit's metered "CorePlus" calls: the free Builder tier of Intuit's App Partner Program gives 500,000 a month and blocks calls above that. Each sync saves how many it made (`intuit_calls` in `sync_runs.counts`).

## Consequences

- No database change: `connections.environment` already existed.
- The health page has a "QuickBooks real companies" line: off, on, or switched on without keys (down).
- `pnpm qb:sandbox-check` always uses the development keys, whatever `INTUIT_ENVIRONMENT` says, and still refuses a production connection.
- Moving a company from a sandbox company to a real one changes the QuickBooks company (realm) it reads; the full reload that needs is chunk QB-B, its own change.
- Code: `packages/connectors/src/quickbooks/oauth.ts` (`quickBooksOAuthSettingsFromEnv`, `quickBooksConfigFor`, `intuitKeysFromEnv`), `packages/connectors/src/shared/oauth-state.ts`, `packages/jobs/src/quickbooks/deps.ts`, `packages/jobs/src/functions/quickbooks.ts`, the start, callback, disconnect and webhook routes, `apps/app/src/env.ts`, `apps/app/src/lib/health.ts`.
