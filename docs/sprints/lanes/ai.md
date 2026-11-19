# AI CFO lane · status

Back to the [sprints index](../README.md) · plan: [phase 5](../../plan/05-ai-cfo.md) · docs: [`docs/ai/`](../../ai/README.md).

The lane's own status page for the overnight run of 19–20 Nov 2026. The lane builds `packages/ai` as a library: no database, no routes, no screens. What the other lanes must add is in [`docs/ai/wiring.md`](../../ai/wiring.md).

## S11 · Grounded AI CFO

| Block                            | State                                                   | Where                                                   |
| -------------------------------- | ------------------------------------------------------- | ------------------------------------------------------- |
| S11.1.1 · Read-only tools        | Library done; wiring pending (the Postgres `RunReader`) | `packages/ai/src/tools/`, [tools.md](../../ai/tools.md) |
| S11.1.2 · Company scope          | Library done; RLS tests are the accounts lane's         | `packages/ai/src/tools/toolset.ts`                      |
| S11.1.3 · "What's missing" facts | Done                                                    | `packages/ai/src/tools/missing.ts`                      |
| S11.1.4 · Tool catalogue         | Done                                                    | [tools.md](../../ai/tools.md)                           |

## Decisions taken (all provisional: decided autonomously 19–20 Nov; Arnav to confirm)

1. **Units:** money in whole cents, percentages in basis points, months with one decimal at most.
2. **No arithmetic, including differences:** a change between two months is a fact the engine saves (`<metric>.change_mom`). The engine lane owes these.
3. **Rule constants are facts** (24-month forecast, 6-month window, the growth caps), so they can be said and checked.
4. **A sync older than 36 hours is stale** (the owner gave no threshold).
5. **Custom scenario facts are refused by the tools** unless the founder asked about the Custom scenario.

## How to demo

`pnpm --filter @stratiq/ai test` runs every test without a database, a network or an API key.
