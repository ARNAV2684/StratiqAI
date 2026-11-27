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

The storage interfaces are listed under "Storage interfaces" below. Each has an in-memory implementation used by the tests; the Postgres implementations are thin adapters written by the lane that owns the database.

Tests never reach the network: they pass a stub `fetch` (`src/testing/stub-fetch.ts`).

## Folders

| Folder             | What it holds                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------ |
| `src/shared/`      | Things both connectors use: OAuth `state`, the secret store, redaction, small JSON helpers |
| `src/stripe-data/` | Reading a client's Stripe. Public API: `@stratiq/connectors/stripe-data`                   |
| `src/quickbooks/`  | QuickBooks: parked on `parked/s6-s7-connectors` until S7                                   |
| `src/testing/`     | Test helpers (stub fetch, fake clock). Not part of the public API                          |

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

## Storage interfaces (the contract with the database lane)

All are in `src/shared/stores.ts` and `src/shared/secret-store.ts`. The in-memory versions in `src/shared/memory-stores.ts` are the reference behaviour; `src/shared/memory-stores.test.ts` is the test an adapter should also pass.

| Interface                                                               | Table it maps to                                                                                     | What the adapter must guarantee                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SecretStore` (`put`, `get`, `delete`) and `TokenStore<T>` on top of it | Supabase Vault                                                                                       | Values are encrypted; only server code can read them                                                                                                                                                                                                    |
| `RawStore` (`put`, `latest`, `listLatest`, `history`)                   | `raw_records` (S5.2.2)                                                                               | Append-only. `put` adds a new version or does nothing; it does nothing when the newest version of the same (`company_id`, `source`, `object_type`, `source_id`) has the same `hash` and `deleted` flag. Unique key on those four columns plus `version` |
| `CursorStore` (`get`, `set`, `clearJob`)                                | a small `sync_cursors` table (not in the plan's list; suggested) keyed by company, source, job, step | One saved position per step, so a killed job resumes                                                                                                                                                                                                    |
| `EventLedger` (`has`, `record`)                                         | a `processed_events` table keyed by source and event ID                                              | `record` returns false when the event was already there                                                                                                                                                                                                 |
| `ProgressListener` (a function)                                         | Inngest realtime, or a `sync_progress` row                                                           | Best effort; a failure never stops a load                                                                                                                                                                                                               |

`RawRecordInput.sourceTimestamp` (seconds) says how fresh a copy is: the fetch time for a listed object, the event's `created` for a webhook. It is what makes late events safe to refuse.

**The Postgres adapters (S6 chunk C)** are in `@stratiq/db/connectors` (`packages/db/src/connectors/`), never in this library: `SupabaseRawStore`, `SupabaseCursorStore`, `SupabaseEventLedger` and `VaultSecretStore`, plus helpers for the `connections` row, `sync_runs` and writing the cleaned rows. Their tables and the three Vault functions come from migration `connector_stores`. `stores.db.test.ts` checks them against the in-memory stores, version for version, on CI's throwaway database only (a CI step with `STRATIQ_STORES_DB=1`; it refuses any database that isn't on loopback). Two things changed in `raw_records` for them: a `deleted` flag and `source_timestamp`, and the old "same content stored once" rule became "one row per version", because content can go back to an earlier copy (A, then B, then A again is three versions).

## Stripe: first load (S6.2)

`createStripeDataClient` is the only way a request reaches Stripe's data API. It has two guards that cannot be switched off: it throws on any method but GET before anything is sent, and it throws when created with a key that is not `sk_test_…` or `rk_test_…` ([ADR-0072](../decisions/ADR-0072-stripe-data-client-guards.md)). It paces requests (10 a second by default; Stripe allows 25 reads a second in test mode) and retries 429, 5xx and network errors with backoff, honouring `Retry-After`. Every request pins `Stripe-Version` to `STRIPE_DATA_API_VERSION` (`2026-10-28.endive`), so every connected account answers in the same shape (Arnav, 19 Nov 2026; ADR-0072).

`runStripeFirstLoad` reads, in this order: customers, products, prices, coupons, subscriptions (`status=all`), then invoices, charges, refunds, payouts, balance transactions, disputes and credit notes for the last 24 months (`created[gte]` = the first day of the month 24 months ago, UTC). Standing records are read whole, because a subscription that started three years ago still bills today. An invoice with more than one page of lines has the rest fetched from `/invoices/{id}/lines` and stored as `invoice_line` records with the source ID `{invoice}/{line}`.

```mermaid
flowchart LR
  J[Job runner] --> R[runStripeFirstLoad]
  R -->|per object type| C{cursor done?}
  C -->|yes| S[skip, report skipped]
  C -->|no| P[GET one page]
  P --> W[rawStore.put each object]
  W --> K[cursorStore.set: last ID, count]
  K -->|has_more| P
  K -->|no more| D[report done]
```

**Resume.** The cursor is saved only after a whole page is stored. A run that is killed and started again skips finished object types without a request, and continues the unfinished one from the last saved page. Anything it stores a second time is a no-op in the raw store. The date window is saved with the cursor, so a load resumed in a later month reads the same range.

**Progress.** The runner sends a `ProgressEvent` when an object type starts, after each page, and when it ends (`skipped` on a resume). `progressSnapshot` folds the events into what the "reading your books" screen shows: each step's state and count, and the fraction of steps finished.

## Stripe: keep fresh (S6.3)

| Function                            | When                                                 | What it does                                                                                                                                                                                                       |
| ----------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `handleStripeDataEvent(event, ctx)` | The webhook route, after `verifyStripeDataSignature` | Stores the object snapshot the event carries. Idempotent by event ID (`duplicate`). Ordering-safe: a snapshot older than the copy we hold is `stale` and is not applied. Keeps every event as a raw `event` record |
| `runStripeCatchUp(ctx)`             | Nightly, and on "Refresh now"                        | Lists Stripe's events since the last position, handles them oldest first through the same function, then saves the new position. Missed webhooks are recovered; delivered ones are duplicates                      |
| `decideRefresh(...)`                | Before "Refresh now" starts a sync                   | Pure rate limit per company and source: 5 minutes apart, 12 in any 24 hours, none while a sync runs                                                                                                                |

The catch-up's first position is the moment the first load started, so a change made during the load is not lost. Stripe keeps events for 30 days: if the last sync is older, `runStripeCatchUp` returns `needs-full-reload` and the job clears the first-load cursors and loads again.

`customer.subscription.deleted` means "cancelled": the subscription is stored with its new status, not marked deleted. A real deletion (`customer.deleted`, `product.deleted` …) appends a version with `deleted = true`; nothing is erased. `account.application.deauthorized` returns `deauthorized`, and the caller marks the connection disconnected.

## QuickBooks (S7)

The QuickBooks half of the library (one-click connect, first load, keep fresh) stays on `parked/s6-s7-connectors` until S7 brings it back (Arnav, 27 Nov 2026: "Stripe part only"). Its section of this page comes back with it.

## What the database lane wires up

| Block  | Library part (done here)                                                                                          | Wiring still needed                                                                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| S6.1.1 | `buildStripeAuthorizeUrl`, `handleStripeCallback`, `stripeConnectFromEnv`, `createOAuthState`, `verifyOAuthState` | `GET /api/connect/stripe/start` and `/callback` routes; the nonce cookie; a server-side state secret                                                 |
| S6.1.2 | `SecretStore`, `stripeTokenStore`, `saveStripeConnection`, `loadStripeCredentials`, `createRedactingLogger`       | Done (chunk C): `VaultSecretStore`, `saveStripeConnectionRow`                                                                                        |
| S6.1.3 | `disconnectStripe`, `deauthorizeStripeAccount`                                                                    | The disconnect route; write `outcome.audit` to the audit log                                                                                         |
| S6.2.1 | `createStripeDataClient`, `STRIPE_OBJECTS`, `RawStore`                                                            | Done (chunk C, D): `SupabaseRawStore`; subscriptions are read with their discounts expanded                                                          |
| S6.2.2 | `runStripeFirstLoad`, `isStripeFirstLoadComplete`, `CursorStore`                                                  | Done (chunk D): the `stripe-data-sync` job runs one step per object type over `SupabaseCursorStore`                                                  |
| S6.2.3 | `ProgressEvent`, `progressSnapshot`, `fanOutProgress`                                                             | Done (chunk D): running counts go to `sync_runs.counts`; the screen comes in chunk E                                                                 |
| S6.2.4 | none (email belongs to the jobs and email packages)                                                               | Send the "first load finished" email when `isStripeFirstLoadComplete` turns true                                                                     |
| S6.3.1 | `handleStripeDataEvent`, `EventLedger`                                                                            | Done (chunk D): the route checks the signature, finds the company by `external_account_hash`, stores the event, then sends `stripe-data/changed`     |
| S6.3.2 | `runStripeCatchUp`                                                                                                | Done (chunk D): the sync job catches up when the first load is finished; a gap over 30 days starts the first load again                              |
| S6.3.3 | `decideRefresh`, `DEFAULT_REFRESH_POLICY`                                                                         | Done (chunk D): `POST /api/connections/stripe/refresh` (the button comes in chunk E)                                                                 |
| S6.3.4 | none (the schedule belongs to `packages/jobs`)                                                                    | Done (chunk D): `stripe-data-nightly` runs hourly and starts the sync where it is 2 a.m. locally, then sends `engine/run.requested` (S8 will listen) |

## Stripe: raw → cleaned (S6.4)

`src/stripe-data/clean.ts` turns raw copies into the `stripe_*` rows of [canonical-shapes](../data/canonical-shapes.md). It is pure: no network, no database, no clock. The rows are exactly the canonical shape; the database writer adds `synced_at`.

| Function                                  | What it does                                                                                                                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cleanStripeObject(history, ctx)`         | One object from its raw history (oldest first). The row carries the newest `version`; a deletion sets `deleted_at` and keeps the last full content (a deletion stub is not read) |
| `cleanStripeRecords(histories, ctx)`      | Many objects. An object that can't be cleaned is left out whole and listed in `problems` (its raw copy stays). Coupons, disputes, credit notes and events are stored raw only    |
| `countsInSums(row, { isTestCompany })`    | Whether a row is added up: never when deleted or non-USD; test-mode rows only for the practice company (S6.4.3, S6.4.4)                                                          |
| `stripeCleaningItems(rows, companyId, …)` | The "Action required" items: `test-mode-records-ignored` (Low) and `non-usd-records` (Medium), for S13                                                                           |

**Both shapes (ADR-0072).** The older shape (`line.price`, `line.type`, `invoice.subscription`, `invoice.tax`) and the one the pinned `2026-10-28.endive` answers with (`line.pricing.price_details`, `line.parent.*_details`, `invoice.parent.subscription_details`, `invoice.total_taxes`). The newer line names its price but not its type or interval, so `ctx.prices` (the raw prices) is passed in; a line whose price is missing is a problem, never a guess.

**The answer key is the test.** `clean.test.ts` cleans the practice company's raw files (`fixtures/practice-company/stripe/`) and checks every row of every table against `fixtures/practice-company/canonical/`.

**Choices to know about:**

- A line has no history of its own at Stripe, so it carries the version of the invoice copy it came in.
- `discount_cents` on an invoice is the sum of `total_discount_amounts`. `tax_cents` is `tax`, or the sum of `total_taxes`.
- `discount_percent_off` needs the discount expanded. A bare `di_…` ID gives null; the first load asks Stripe to expand them (`expand[]=data.discounts`, chunk D). A webhook's subscription comes unexpanded, so its percent stays null until the next load reads it.
- A balance transaction's `payout_id` comes from `ctx.payoutOfBalanceTransaction`: Stripe doesn't put it on the transaction. Chunk D fills it: `linkStripePayouts` lists each payout's transactions (`GET /v1/balance_transactions?payout=po_…`) and keeps the answer as a raw `payout_balance_transactions` record, read once for a paid payout. Balance transactions carry no `livemode`; `ctx.livemode` (the connection's mode) is used.
- Newer API versions no longer put the invoice on a charge: `invoice_id` is null then.
- A customer or product with no currency takes the home currency (`usd`).

QuickBooks' cleaned ledger (S7.4) comes back with the QuickBooks half.
