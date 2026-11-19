# AI CFO lane · status

Back to the [sprints index](../../README.md) · plan: [phase 5](../../../plan/05-ai-cfo.md) · docs: [`docs/ai/`](../../../ai/README.md).

The lane's own status page for the overnight run of 19–20 Nov 2026. The lane builds `packages/ai` as a library: no database, no routes, no screens. What the other lanes must add is in [`docs/ai/wiring.md`](../../../ai/wiring.md).

## S11 · Grounded AI CFO

| Block                                      | State                                                                                  | Where                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| S11.1.1 · Read-only tools                  | Library done; wiring pending (the Postgres `RunReader`)                                | `packages/ai/src/tools/`, [tools.md](../../../ai/tools.md)                     |
| S11.1.2 · Company scope                    | Library done; RLS tests are the accounts lane's                                        | `packages/ai/src/tools/toolset.ts`                                             |
| S11.1.3 · "What's missing" facts           | Done                                                                                   | `packages/ai/src/tools/missing.ts`                                             |
| S11.1.4 · Tool catalogue                   | Done                                                                                   | [tools.md](../../../ai/tools.md)                                               |
| S11.2.1 · Models (DEC-10)                  | Done: `ModelClient`, Anthropic adapter, stand-in (ADR-0024 already records the choice) | `packages/ai/src/model/`                                                       |
| S11.2.2 · System prompt                    | Done                                                                                   | `packages/ai/src/prompts/system.v1.md`, [pipeline.md](../../../ai/pipeline.md) |
| S11.2.3 · Tool-use loop, streaming, limits | Library done; wiring pending (the streaming route `POST /api/ai/ask`)                  | `packages/ai/src/pipeline/ask.ts`, [wiring.md](../../../ai/wiring.md)          |
| S11.2.4 · Answer format                    | Library done; wiring pending (the chat screen renders it)                              | `packages/ai/src/pipeline/answer.ts`                                           |
| S11.2.5 · Custom scenario answers          | Done                                                                                   | `ask.test.ts`                                                                  |
| S11.7.3 · Out-of-scope refusals            | Done (built with the pipeline)                                                         | `packages/ai/src/pipeline/scope.ts`                                            |

## Decisions taken (all provisional: decided autonomously 19–20 Nov; Arnav to confirm)

1. **Units:** money in whole cents, percentages in basis points, months with one decimal at most.
2. **No arithmetic, including differences:** a change between two months is a fact the engine saves (`<metric>.change_mom`). The engine lane owes these.
3. **Rule constants are facts** (24-month forecast, 6-month window, the growth caps), so they can be said and checked.
4. **A sync older than 48 hours is stale,** the same as the engine (ADR-0042).
5. **Custom scenario facts are refused by the tools** unless the founder asked about the Custom scenario.
6. **Check, then stream:** the draft is never shown; only checked text is streamed ([ADR-0091](../../../decisions/ADR-0091-ai-answer-pipeline.md)).
7. **Out-of-scope requests are refused by fixed rules** before any model call.
8. **Limits per question:** 6 model turns, 45 seconds, $0.15.
9. **The Anthropic adapter uses the official SDK,** loaded only when a key is present; the stand-in is rule-based and labelled in every answer.

## How to demo

`pnpm --filter @stratiq/ai test` runs every test without a database, a network or an API key.
