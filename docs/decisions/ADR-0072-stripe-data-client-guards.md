# ADR-0072 · The Stripe data client is GET-only and test-key-only, with no switch

- **Plan ID:** S6.2.1 (CLAUDE.md rule 10)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST5), with one change: the API version is pinned.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S6; revisit at S16 (launch)

## Context

The practice sandbox is read-only for us, and V1 never uses live keys. A rule in a document is weaker than a guard in code. The question was whether the client should carry an "allow live mode" option now, ready for launch.

## Decision

1. `createStripeDataClient` throws on any HTTP method but GET, before anything is sent.
2. It throws when created with a key that is not `sk_test_…` or `rk_test_…`. There is **no option** to allow a live key.
3. ~~The API version is not pinned~~ **Changed by Arnav on 19 Nov 2026: the version is pinned** to `STRIPE_DATA_API_VERSION` (`2026-10-28.endive`, the version the practice sandbox answers with), so every connected account answers in the same shape. Moving to a newer version is a deliberate change with a test run. The mappers still accept both shapes. The original text: the API version is not pinned: the connected account's default version answers, and the mappers accept both the older invoice-line shape (`price`, `subscription`, `tax_amounts`) and the newer one (`pricing.price_details`, `parent.subscription_item_details`, `taxes`). The practice sandbox answers with `2026-10-28.endive`.
4. Catch-up reads Stripe's events list. Events are kept for 30 days; an older gap triggers a full reload.

## Why

- With no switch, no configuration mistake can reach a live account or write to the sandbox.
- Real companies will need live reads. That is a deliberate change with its own review at launch, not a flag someone can flip.
- Connected accounts run many API versions; a tolerant mapper is safer than assuming one.

## Consequences

- Before the first real company connects (S16), guard 2 must be replaced by an explicit, reviewed live-mode path. This is a known launch task.
- The OAuth helpers send POST requests to `connect.stripe.com` (token exchange, deauthorize). They use the platform's credentials, never the sandbox key, and do not go through this client.

## Follow-ups

- S16: design the live-mode path (who may enable it, per connection, audited).

## Launch (Arnav, 19 Nov 2026)

Test keys only stays, with no switch in the code. Allowing live keys is an explicit block in S16 (first real founder). It gets decided and reviewed then, not prepared now.
