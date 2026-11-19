# Lane status · connectors (S6, S7 library parts)

Overnight run, 19–20 Nov 2026. This lane builds `packages/connectors` as a library ([ADR-0070](../../decisions/ADR-0070-connectors-as-a-library-with-storage-interfaces.md)). It has no database, routes or jobs: those are wired later by the lane that owns the database. Design: [`docs/architecture/connectors.md`](../../architecture/connectors.md).

"Library done" means the logic and its tests are merged; the block's issue stays open until the table, route or job exists.

## Chunks

| Chunk (branch)           | Blocks                                                                                                           | State   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------- |
| `s6-1-stripe-connect`    | S6.1.1, S6.1.2, S6.1.3 library done · S6.1.5 done · S6.1.4 not this lane (screens)                               | PR #300 |
| `s6-2-stripe-first-load` | S6.2.1, S6.2.2, S6.2.3, S6.3.1, S6.3.2, S6.3.3 library done · S6.2.4 (email) and S6.3.4 (schedule) not this lane | PR open |

## Blocked

| Block                  | What is missing                                                                                                                            | Who unblocks       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| S6.1.1 live round trip | A separate StratiqAI Stripe platform account in test mode with Connect OAuth on (`STRIPE_CONNECT_CLIENT_ID`, `STRIPE_PLATFORM_SECRET_KEY`) | Arnav or the owner |

## Decisions taken

- [ADR-0070](../../decisions/ADR-0070-connectors-as-a-library-with-storage-interfaces.md): connectors are a library with storage interfaces.
- [ADR-0071](../../decisions/ADR-0071-oauth-state-and-account-ids.md): signed, expiring OAuth state; account IDs only in the secret store.
- [ADR-0072](../../decisions/ADR-0072-stripe-data-client-guards.md): the Stripe data client is GET-only and test-key-only, with no switch.

## How to demo

```bash
pnpm --filter @stratiq/connectors test
```

The first load was also run once against the live practice sandbox through the real client (GET only): 12 customers, 4 products, 4 prices, 12 subscriptions, 12 invoices, 12 charges, 12 balance transactions, nothing else, in 12 requests. That matches the inventory in spike S0.5.5.
