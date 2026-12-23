# Intuit production app review · checklist (S0.2.5, S7.6.3)

**Status (18 Dec 2026, QB-C):** the code for real companies is merged ([ADR-0108](../decisions/ADR-0108-quickbooks-two-key-pairs.md), #532; a new QuickBooks company gets a full first load, #533). What is left is on the Intuit side and needs the owner's or Arnav's own Intuit sign-in: the production settings, the questionnaire, then the keys. **Not submitted yet.**

Real QuickBooks companies can connect only with the app's **production keys**, and Intuit shows those only after it approves the app questionnaire. Intuit's form changes over time: read its current questions before answering, and use section 4 for our answers.

## 0 · Before you start

1. **Pick the deployed address.** Intuit needs HTTPS addresses it can reach: the app's (`APP_URL`, e.g. the demo deploy) and the public website's (`WEB_URL`). Not `localhost`. Arnav picks it ("i will tell you that", 17 Dec 2026).
2. **Print the exact values to paste.** Run this (addresses and setting names only, no key):

   ```powershell
   pnpm qb:intuit-settings https://<app address> https://<website address>
   ```

   It prints the redirect, launch, disconnect and webhook addresses, the record types to tick and where each Intuit value goes. It ends with "Fix first" (exit 1) if Intuit would refuse an address.

3. **The privacy policy and terms pages.** They exist at `<WEB_URL>/legal/privacy` and `<WEB_URL>/legal/terms` but are still marked **Draft**. The owner approves their final words before the questionnaire is sent (S14.4.4).

## 1 · Account and app (done 5 Dec 2026)

- [x] An Intuit developer account and an app with the scope `com.intuit.quickbooks.accounting` only. We never ask for payments or payroll scopes.
- [x] Development keys in `..\.secrets\local.env` as `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET` (the second Intuit app, 5 Dec).
- [x] US sandbox companies (Sandbox Co reads one).
- [ ] Development **Webhooks** page: endpoint from step 0.2, record types from step 0.2, then its verifier token into `..\.secrets\local.env` as `INTUIT_WEBHOOK_VERIFIER_TOKEN`. Needs the deployed address (Intuit can't reach `localhost`); until then changes arrive nightly and on "Refresh now".

## 2 · The production side of the Intuit app (owner or Arnav, signed in to Intuit)

In the Intuit developer portal, open the app → **Production** (Keys and credentials / App settings). Paste the values `pnpm qb:intuit-settings` printed:

- [ ] **Redirect URI:** `<APP_URL>/api/connect/quickbooks/callback`. The same address goes under the development keys too, so a sandbox company can connect on the deployed app.
- [ ] **Host domain**, **Launch URL** (`<APP_URL>/connections`) and **Disconnect URL** (`<APP_URL>/connections`).
- [ ] **Privacy policy** and **End-user licence / terms** URLs (step 0.3).
- [ ] App name, logo, short description, categories, support contact (owner, brand kit).
- [ ] Countries: US only in V1.
- [ ] **App assessment questionnaire:** answers in section 4. Submit. Intuit may come back with questions: answer within a day. Record the date and the outcome in `docs/runbooks/access.md`.
- [ ] Intuit's App Partner Program tier: Builder (free) is enough to start. It allows 500,000 metered reads ("CorePlus" calls) a month and blocks calls above that. Each sync records its count as `intuit_calls` (ADR-0108).

## 3 · Once Intuit approves: keys and switches

- [ ] Copy the production **Client ID** and **Client Secret** into `..\.secrets\local.env` as `INTUIT_PROD_CLIENT_ID` and `INTUIT_PROD_CLIENT_SECRET`, and into the deployment's environment settings. Never into chat, a doc or the repo.
- [ ] Production **Webhooks** page: the same endpoint and record types as step 0.2, and its verifier token as `INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN`.
- [ ] Set `INTUIT_ALLOW_PRODUCTION=true` (and `APP_URL` to the HTTPS address) where the live test runs. Optional: `INTUIT_ENVIRONMENT=production` sends "Connect to QuickBooks" to real companies by default; without it, `/api/connect/quickbooks/start?environment=production` connects one.
- [ ] Run `pnpm setup:env` locally, restart, and open `/health`: "QuickBooks real companies" reads **on: production keys set**.
- [ ] The live round trip: [`quickbooks.md`](quickbooks.md), "The live round trip" (chunk QB-D).

To stop reading every real company at once, set `INTUIT_ALLOW_PRODUCTION` to anything but `true`. Founders can still disconnect.

## 4 · Security and data questions, with our answers

| Topic                     | Our answer                                                                                                                                              | Where it is proven                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| What data we read         | Read-only: company info, chart of accounts, customers, vendors, the ledger report, P&L and balance sheet reports, transaction entities, the change feed | `docs/runbooks/quickbooks.md`              |
| Do we write to QuickBooks | Never                                                                                                                                                   | Connector has no write calls               |
| Token storage             | Access and refresh tokens encrypted at rest (Supabase Vault), never in logs or the browser                                                              | ADR-0021, S6.1.2, S7.1.2                   |
| Token refresh             | Automatic; the newest refresh token is always saved; a failure marks the connection broken and asks the founder to reconnect                            | S7.1.2, S7.1.3                             |
| Transport                 | HTTPS only                                                                                                                                              | Vercel, Supabase                           |
| Data isolation            | Row-level security on every table; tests in CI prove one company can't read another                                                                     | `docs/security/rls-matrix.md` (S14.1.1)    |
| Staff access              | No access to client numbers by default; break-glass needs a reason, is time-limited and logged                                                          | S3.4.6, S14.1.4                            |
| Audit trail               | Every write is logged; records can't be edited or deleted by the app                                                                                    | S14.3                                      |
| Disconnect and deletion   | Disconnect revokes tokens and stops syncs; a company can have all its data deleted                                                                      | S14.4                                      |
| Subprocessors             | Supabase, Vercel, Anthropic, Resend, Inngest, Sentry, PostHog, Stripe                                                                                   | `docs/security/subprocessors.md` (S14.4.4) |
| AI use of the data        | The AI answers only from saved numbers of the founder's own company; financial data is not used to train models                                         | `docs/ai/`, S11.7                          |
| Incident response         | Runbook and contacts                                                                                                                                    | `docs/runbooks/incidents.md` (S14)         |
| Webhooks                  | Verifier token checked on every notification                                                                                                            | S7.3.2                                     |

## 5 · Technical requirements Intuit checks

- [x] The official "Connect to QuickBooks" button and wording (S7.1.5, 29 Nov).
- [x] The OAuth `state` parameter is checked (S7.1.1); since ADR-0108 it also names the key set.
- [ ] Errors are handled and shown plainly: expired token, revoked access, throttling.
- [ ] A disconnect inside QuickBooks is handled: the connection shows as broken, with a reconnect button. Built (S7.1.3); checked live in QB-D.
- [x] Throttling limits are respected (S7.2.6: 5 requests a second per company, retries with back-off).

## 6 · Order of the whole thing

1. Step 0: the address, the printed values, the final privacy and terms pages.
2. Section 2: the production settings and the questionnaire. Wait for Intuit's answer, which can take days to weeks.
3. Section 3: keys, webhooks, the switch.
4. QB-D: connect a real QuickBooks Online company (a trial company of our own, not a customer's books) and run the live round trip.
