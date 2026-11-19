# ADR-0071 · OAuth state is signed and expiring; account IDs live only in the secret store

- **Plan ID:** S6.1.1, S6.1.2, S7.1.1
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST5). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S6

## Context

Both connect flows (Stripe Connect and Intuit OAuth) need a `state` value that stops cross-site request forgery. The connections table also needs a way to match an incoming Stripe webhook (`event.account`) to a company, while the rule is that tokens and account IDs never sit outside the secret store.

## Decision

1. `state` is `base64url(payload).base64url(HMAC-SHA256)`. The payload holds the provider, company, user, a random nonce and an expiry (10 minutes). It needs no table. The callback also compares the nonce with a cookie set when the flow started.
2. A state issued for one provider is refused by the other.
3. The Stripe connected account ID and the QuickBooks company ID (realm) are treated like tokens: stored only in the secret store, hidden by the redacting logger. The `connections` row keeps `externalAccountHash`, a SHA-256 of the ID, for lookups.
4. With Stripe's read-only scope we keep only the account ID and read with the platform key plus `Stripe-Account`. Stripe's OAuth access and refresh tokens are dropped at the callback.

## Why

- A signed state needs no storage and cannot be forged or replayed after it expires.
- A hash gives the webhook route its lookup without widening where the ID is stored.
- Fewer stored tokens means less to protect and rotate.

## Consequences

- The app needs one server-side secret for signing state values (any long random value; not a Stripe or Intuit key).
- The plan's `connections.external account ID` column (S5.2.1) holds the hash, not the ID. If support staff need to see the ID, they read it through the secret store, which is audited.

## Follow-ups

- Confirm with the database lane that `connections` stores `external_account_hash`.
