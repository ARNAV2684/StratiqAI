# Connectors (`packages/connectors`)

Back to the [architecture index](README.md) · plan: [Phase 3 · Data in](../plan/03-data-in.md) · decisions: [ADR-0070](../decisions/ADR-0070-connectors-as-a-library-with-storage-interfaces.md), [ADR-0071](../decisions/ADR-0071-oauth-state-and-account-ids.md).

The connectors read a company's own Stripe and QuickBooks, read-only. They store an exact raw copy first, then build cleaned rows from it. The engine calculates from the cleaned rows; the connectors never calculate a number that reaches a screen.

## How the package is built

`packages/connectors` is a **library**. It has no database, no HTTP routes, no job runner and no environment access of its own. Everything outside is passed in:

| Passed in   | Type              | Who provides the real one                         |
| ----------- | ----------------- | ------------------------------------------------- |
| The network | `FetchLike`       | the global `fetch`                                |
| Time        | `Clock`, `Sleep`  | `systemClock`, `realSleep`                        |
| Secrets     | `SecretStore`     | the database lane, over Supabase Vault (ADR-0021) |
| Logging     | `ConnectorLogger` | `createRedactingLogger(sink)` around any sink     |

Storage interfaces for raw records, cleaned rows, cursors and the sync log arrive with the first-load chunk (S6.2) and are listed below as they land. Each has an in-memory implementation used by the tests; the Postgres implementations are thin adapters written by the lane that owns the database.

Tests never reach the network: they pass a stub `fetch` (`src/testing/stub-fetch.ts`).

## Folders

| Folder             | What it holds                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------ |
| `src/shared/`      | Things both connectors use: OAuth `state`, the secret store, redaction, small JSON helpers |
| `src/stripe-data/` | Reading a client's Stripe. Public API: `@stratiq/connectors/stripe-data`                   |
| `src/quickbooks/`  | Reading a client's QuickBooks. Public API: `@stratiq/connectors/quickbooks`                |
| `src/testing/`     | Test helpers (stub fetch, fake clock). Not part of the public API                          |
| `fixtures/`        | Recorded and synthetic API responses for tests                                             |

The wall: nothing here imports `@stratiq/billing` or names a `STRIPE_BILLING_*` variable (ADR-0008). `pnpm lint` checks it.

## Stripe: one-click connect (S6.1)

One-click Stripe is Connect OAuth with the read-only scope, on a separate StratiqAI platform account (ADR-0022). It sits behind the flag `STRIPE_CONNECT_ENABLED`. Until the platform account exists, the connector reads the practice sandbox with a direct key through the same `StripeCredentials` type:

```ts
type StripeCredentials =
  | { kind: 'direct-key'; key: string } // the sandbox tonight; a pasted restricted key later
  | { kind: 'connect'; platformKey: string; accountId: string }; // one-click
```

### Connect sequence

```mermaid
sequenceDiagram
  autonumber
  actor F as Founder (browser)
  participant A as App route (accounts lane)
  participant L as connectors library
  participant S as Stripe (connect.stripe.com)
  participant V as Secret store (Vault)
  participant D as connections table

  F->>A: Click "Connect Stripe"
  A->>L: stripeConnectFromEnv(env) · buildStripeAuthorizeUrl(company, user)
  L-->>A: URL with scope=read_only and a signed, expiring state
  A-->>F: Set the nonce cookie, redirect to Stripe
  F->>S: Sign in to their own Stripe, approve read-only access
  S-->>F: Redirect to /api/connect/stripe/callback?code=…&state=…
  F->>A: Callback
  A->>L: handleStripeCallback(query, expectedNonce)
  L->>L: Check the state signature, expiry, provider and nonce
  L->>S: POST /oauth/token (code, platform key)
  S-->>L: stripe_user_id (acct_…), scope
  L-->>A: ok, account ID, credentials
  A->>L: saveStripeConnection(callback, secrets)
  L->>V: put(connection/stripe/{company}, account ID)
  L-->>A: Connection row (reference and hash only)
  A->>D: Insert the row, write the audit log
  A-->>F: "Connected". The first load is queued
```

Failure paths, each returned as a code the screen can show: `cancelled` (the founder said no), `invalid-state` (forged, expired, or from another browser; Stripe is never called), `failed` (Stripe refused the code), `wrong-scope` (anything other than `read_only` is refused).

### Where secrets go

- The connected account ID (and a pasted key) live **only** in the secret store, under `connection/stripe/{companyId}`.
- The `connections` row holds the reference (`tokenRef`) and `externalAccountHash`, a SHA-256 of the account ID, so the webhook route can find the company for an incoming event without the ID being stored anywhere else.
- Stripe's own access and refresh tokens from the OAuth exchange are dropped: with the read-only scope we read through the platform key plus the `Stripe-Account` header.
- Every log line goes through `createRedactingLogger`. It hides values under sensitive field names and anything shaped like a key, token, one-time code, account ID or signed state, including inside URLs and error messages.

### Disconnect

`disconnectStripe` revokes access at Stripe (`POST /oauth/deauthorize`), deletes the secret, and returns the connection marked `disconnected` plus an audit line. Raw and cleaned rows stay. If Stripe cannot be reached, our side still disconnects and the outcome says access was not revoked at Stripe.

## What the database lane wires up

| Block  | Library part (done here)                                                                                          | Wiring still needed                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| S6.1.1 | `buildStripeAuthorizeUrl`, `handleStripeCallback`, `stripeConnectFromEnv`, `createOAuthState`, `verifyOAuthState` | `GET /api/connect/stripe/start` and `/callback` routes; the nonce cookie; a server-side state secret |
| S6.1.2 | `SecretStore`, `stripeTokenStore`, `saveStripeConnection`, `loadStripeCredentials`, `createRedactingLogger`       | `SecretStore` over Supabase Vault; the `connections` row (`StripeConnectionRecord`)                  |
| S6.1.3 | `disconnectStripe`, `deauthorizeStripeAccount`                                                                    | The disconnect route; write `outcome.audit` to the audit log                                         |

## To reconcile with canonical-shapes

_Filled in by the mapper chunks (S6.4, S7.4)._
