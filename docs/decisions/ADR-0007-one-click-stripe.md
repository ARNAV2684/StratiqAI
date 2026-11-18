# ADR-0007 · One-click Stripe in V1

- **Plan ID:** L6
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

In the owner's questionnaire (Q15) the founder would paste a Stripe key into the app. Pasting a key is fiddly and easy to get wrong for a non-technical founder.

## Decision

V1 connects the founder's Stripe with one click. This replaces the pasted key as the main path.

## Why

- One click matches the QuickBooks connection, so both feel the same.
- The founder never copies a secret by hand.
- Access can be limited to read-only.

## Consequences

- The method is chosen in [ADR-0022](ADR-0022-stripe-one-click-method.md) (Stripe Connect OAuth, read-only).
- It needs a StratiqAI Stripe platform account, which is not yet in hand.
- The pasted restricted key stays only as a guided fallback if one-click is blocked.
- The Lucid field map is out of date on this point.
