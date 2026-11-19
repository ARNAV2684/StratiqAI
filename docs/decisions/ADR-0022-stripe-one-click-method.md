# ADR-0022 · Stripe one-click method: Connect OAuth, read-only

- **Plan ID:** DEC-08
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0 (spike S0.5.1)

## Context

One-click Stripe is locked for V1 ([ADR-0007](ADR-0007-one-click-stripe.md)). The open question was how: Stripe Connect OAuth with read-only access, or a Stripe App install. The evidence is in the spike report [`spikes/S0.5.1-stripe-one-click.md`](spikes/S0.5.1-stripe-one-click.md).

## Decision

- One-click Stripe uses Stripe Connect OAuth with read-only scope, on a separate StratiqAI platform account.
- The fallback is a guided restricted-key paste (the owner's Q15).
- Until the platform account exists, the connector reads the sandbox with `STRIPE_DATA_SANDBOX_KEY` through the same credentials interface.

## Why

- An account cannot connect to itself, so the platform must be a separate StratiqAI account.
- One credentials interface means switching to OAuth later changes nothing else.

## Consequences

- The Connect OAuth flow is built behind a flag (S6.1).
- The platform account is blocked on Arnav and the owner: business details and Stripe's approval.
- S16 depends on that approval.
- Webhook handlers are tested with fixture events signed locally; nothing is written to the sandbox.

## Follow-ups

- Ask the owner for the Connect platform profile ([owner-questions.md](owner-questions.md), question 4).
