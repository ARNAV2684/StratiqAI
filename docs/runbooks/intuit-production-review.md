# Intuit production app review · checklist (S0.2.5, S7.6.3)

**Status: prepared on 19–20 Nov 2026. Not submitted. Submitting is the owner's step.**

Real QuickBooks companies can only connect once Intuit approves the app for production. It is the longest lead item in the plan, so it should start as soon as the developer account exists.

The exact questions change over time. Treat this as the list of things to have ready, and read Intuit's current form before answering.

## 1 · Account and app (owner)

- [ ] Intuit developer account under the **company email** (owner's Q22: company-owned accounts).
- [ ] An app with the scope `com.intuit.quickbooks.accounting` only. We never ask for payments or payroll scopes.
- [ ] Development keys in `..\.secrets\local.env` as `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET`.
- [ ] A sandbox company (US).

## 2 · What the app listing needs

| Item                              | Source                                                     | Ready?                   |
| --------------------------------- | ---------------------------------------------------------- | ------------------------ |
| App name, logo, short description | Owner, brand kit                                           | No                       |
| Host domain and launch URL        | DEC-17: `app.stratiqai.ai`                                 | Needs DNS                |
| Connect and reconnect URL         | `/connections` in the app                                  | Built in S6–S7           |
| Disconnect URL                    | `/connections` (disconnect revokes the tokens)             | Built in S7.1.4          |
| Redirect URIs (production, HTTPS) | `https://app.stratiqai.ai/api/connect/quickbooks/callback` | Needs DNS                |
| Privacy policy URL                | Website legal page                                         | Awaiting owner (S14.4.4) |
| End-user licence / terms URL      | Website legal page                                         | Awaiting owner (S14.4.4) |
| Support contact                   | Owner                                                      | No                       |
| Countries                         | US only in V1                                              | Decided                  |

## 3 · Security and data questions, with our answers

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

## 4 · Technical requirements Intuit checks

- [ ] The official "Connect to QuickBooks" button and wording (S7.1.5).
- [ ] The OAuth `state` parameter is checked (S7.1.1).
- [ ] Errors are handled and shown plainly: expired token, revoked access, throttling.
- [ ] A disconnect inside QuickBooks is handled: the connection shows as broken, with a reconnect button.
- [ ] Throttling limits are respected (S7.2.6).

## 5 · Steps to submit (owner, with Arnav)

1. Finish sections 1 and 2.
2. Run the app against the sandbox end to end and record a short screen capture of connect, first load and disconnect.
3. Fill in Intuit's production questionnaire using section 3.
4. Submit. Record the date and the status in `docs/runbooks/access.md`.
5. Answer follow-up questions within a day. Expect the review to take weeks.
