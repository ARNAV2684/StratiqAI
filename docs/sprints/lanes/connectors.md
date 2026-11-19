# Lane status · connectors (S6, S7 library parts)

Overnight run, 19–20 Nov 2026. This lane builds `packages/connectors` as a library ([ADR-0070](../../decisions/ADR-0070-connectors-as-a-library-with-storage-interfaces.md)). It has no database, routes or jobs: those are wired later by the lane that owns the database. Design: [`docs/architecture/connectors.md`](../../architecture/connectors.md).

"Library done" means the logic and its tests are merged; the block's issue stays open until the table, route or job exists.

## Chunks

| Chunk (branch)        | Blocks                                                                             | State   |
| --------------------- | ---------------------------------------------------------------------------------- | ------- |
| `s6-1-stripe-connect` | S6.1.1, S6.1.2, S6.1.3 library done · S6.1.5 done · S6.1.4 not this lane (screens) | PR open |

## Blocked

| Block                  | What is missing                                                                                                                            | Who unblocks       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| S6.1.1 live round trip | A separate StratiqAI Stripe platform account in test mode with Connect OAuth on (`STRIPE_CONNECT_CLIENT_ID`, `STRIPE_PLATFORM_SECRET_KEY`) | Arnav or the owner |

## Decisions taken

- [ADR-0070](../../decisions/ADR-0070-connectors-as-a-library-with-storage-interfaces.md): connectors are a library with storage interfaces.
- [ADR-0071](../../decisions/ADR-0071-oauth-state-and-account-ids.md): signed, expiring OAuth state; account IDs only in the secret store.

## How to demo

```bash
pnpm --filter @stratiq/connectors test
```
