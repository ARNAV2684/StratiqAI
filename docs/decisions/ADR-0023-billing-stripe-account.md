# ADR-0023 · Billing gets its own Stripe test account

- **Plan ID:** DEC-09
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0

## Context

Billing and data Stripe must never mix ([ADR-0008](ADR-0008-two-stripes-separate.md)). The question was whether one StratiqAI Stripe account could serve both billing and the Connect platform with separate keys, or whether to use two accounts.

## Decision

Billing gets its own Stripe test account: a hard wall. Billing code uses `STRIPE_BILLING_*` environment variables only. Until that account exists, billing is built against `stripe-mock` and recorded fixtures.

## Why

- Two accounts make it impossible for a billing key to read client data, or the other way round.
- Billing objects in the practice sandbox would corrupt its MRR.

## Consequences

- Checkout, the customer portal and the billing webhooks are built and tested without a live account (S4.3).
- No billing objects are ever created in the practice sandbox.
- The billing account does not exist yet; someone has to create it.

## Follow-ups

- Create the billing test account and record it in `docs/runbooks/access.md` (block S0.2.3).
