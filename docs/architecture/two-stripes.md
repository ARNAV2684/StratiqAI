# The two Stripes

StratiqAI touches Stripe for two unrelated reasons. They never mix: separate accounts, keys, code, webhooks, tables and screens ([ADR-0008](../decisions/ADR-0008-two-stripes-separate.md), [ADR-0023](../decisions/ADR-0023-billing-stripe-account.md)). This page is for anyone about to write code that says "Stripe" (S4.4.5).

|                           | **Billing**: StratiqAI charging its clients                              | **Data**: reading a client's own Stripe                                                                                             |
| ------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Whose Stripe account      | StratiqAI's own billing account                                          | The client's account, connected one-click through StratiqAI's Connect platform                                                      |
| What we do                | Create customers and subscriptions, take card payments                   | **Read only**: customers, subscriptions, invoices. Never write, never charge                                                        |
| Env vars                  | `STRIPE_BILLING_*`                                                       | `STRIPE_DATA_*`, `STRIPE_CONNECT_CLIENT_ID`, `STRIPE_PLATFORM_SECRET_KEY`                                                           |
| Code                      | `packages/billing`                                                       | `packages/connectors/stripe-data` (on `parked/s6-s7-connectors` until S6); today's webhook check in `apps/app/src/lib/stripe-data/` |
| Webhook                   | `POST /api/webhooks/billing`, `STRIPE_BILLING_WEBHOOK_SECRET`            | `POST /api/webhooks/stripe-data`, `STRIPE_DATA_WEBHOOK_SECRET`                                                                      |
| Tables                    | `billing_*` (ADR-0100), arriving with S4.3                               | The raw store and cleaned ledger (S5, S6)                                                                                           |
| Where the founder sees it | Onboarding step 4, "Your StratiqAI plan"; Settings → Billing             | Onboarding step 6, "Let StratiqAI read your Stripe"; Connections; the Revenue room                                                  |
| Sprint                    | S4.3 (set aside on 24 Nov 2026, Arnav: "keep billing part side for now") | S6                                                                                                                                  |

## What enforces it

| Guard                     | Where                                                                                                      | Proves                                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Different keys            | `apps/app/src/env.ts` (`superRefine`), tested in `env.test.ts`                                             | The app refuses to start if a `STRIPE_BILLING_*` value equals a `STRIPE_DATA_*` value, or if a live key is used locally |
| Different webhook secrets | `packages/billing/src/webhook-signature.test.ts`, `apps/app/src/lib/stripe-data/webhook-signature.test.ts` | Each endpoint rejects an event signed for the other                                                                     |
| Import wall               | `scripts/check-import-walls.mjs`, run by `pnpm lint` and CI                                                | Billing code can't import the data connector, and the reverse                                                           |
| Wording                   | Onboarding steps 4 and 6                                                                                   | Step 4 says the plan "has nothing to do with your Stripe revenue"; step 6 says "We never charge or change anything"     |

## Rules for new code

1. Decide first which Stripe you are touching. If the answer is "both", it is two pieces of code.
2. Never pass a key, a client or a customer id from one side to the other.
3. Billing may write to its own account. Data never writes to a client's account (L7; the practice sandbox is read-only too).
4. Screens never use the bare word "Stripe" for billing: it is "your StratiqAI plan".
