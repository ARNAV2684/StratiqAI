# ADR-0008 · Billing Stripe and data Stripe are fully separate

- **Plan ID:** L7
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

StratiqAI uses Stripe in two different ways: to charge its own clients (billing), and to read a client's own Stripe account (data). Mixing them could charge the wrong party or count StratiqAI's own revenue as a client's.

## Decision

The two Stripes never mix. They use separate keys, code, webhooks, tables and screens.

## Why

- A mistake here is a money or trust problem, not a small bug.
- A hard wall is easier to check than careful sharing.

## Consequences

- `packages/billing` never imports `packages/connectors`.
- Environment variables are split: `STRIPE_BILLING_*` for billing; the data side has its own (tonight `STRIPE_DATA_SANDBOX_KEY`).
- Each side has its own webhook endpoint and its own tables.
- Billing objects are never created in the practice sandbox, because they would corrupt its MRR.
- How far the wall goes at account level is in [ADR-0023](ADR-0023-billing-stripe-account.md).
