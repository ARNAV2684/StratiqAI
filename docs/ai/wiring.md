# Wiring the AI CFO to the database and the app

Back to the [AI CFO index](README.md).

`packages/ai` is a library. It has no database, no routes and no screens. Everything it needs from outside comes through a small interface with an in-memory implementation for tests. This page says exactly what the **accounts lane** (database, routes) and the **app lane** (screens) must add to make it live.

## 1. `RunReader` (reads saved runs)

Interface: `packages/ai/src/run/reader.ts`. In-memory version: `InMemoryRunReader`.

The Postgres adapter implements each method over the engine read API (S8.7), the decisions read API (S10.4.2) and the action items (S13). **Every query runs as the signed-in user through RLS**, never with the service role. Each method receives the company id that the toolset was created with; the adapter must also filter by it.

| Method                                                                     | Reads from                      | Notes                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `latestRun(companyId, kind)`                                               | engine runs                     | `kind` is `standard` or `custom`. Returns the header: `runId`, `rulesVersion`, `createdAt`, `dataAsOf`, `lastSyncedAt`, the rule constants, the flags (history months, capped growth, non-USD rows) and the withheld metrics with reasons |
| `metrics(companyId, runId, { metric, month?, scenario?, includeChange? })` | run results                     | With `includeChange`, also the rows named `<metric>.change_mom` (cents) and `<metric>.change_mom_pct` (basis points). **The engine must save these changes**; the AI never subtracts                                                      |
| `series(companyId, runId, { metric, scenario?, fromMonth?, toMonth? })`    | run results                     | Forecast points carry `confidence: 'lower'` from month 13                                                                                                                                                                                 |
| `drivers(companyId, runId, { metric, month? })`                            | run results                     | Ranked items with current, prior and the saved change                                                                                                                                                                                     |
| `sourceRows(companyId, runId, { rowsRef, page, pageSize })`                | drill-down (S8.7.2)             | Each row carries its `companyId`; the toolset rejects any other                                                                                                                                                                           |
| `scenarios`, `assumptions`                                                 | run results, Custom assumptions | Custom lives in its own run                                                                                                                                                                                                               |
| `decisions(companyId, { kind?, limit })`                                   | Decisions history (S10.4.2)     | Newest first                                                                                                                                                                                                                              |
| `syncStatus(companyId)`                                                    | connections and sync log        | One entry per source with `status` and `lastSyncedAt`                                                                                                                                                                                     |
| `actionItems(companyId, { status? })`                                      | action items (S13)              | Messages are written by fixed rules                                                                                                                                                                                                       |

### What the engine lane owes

- An adapter `fromEngineRun(engineRun): RunFacts` once the engine's run output types are on `main` (we will write it in `packages/ai/src/run/` and build the fixture from the practice company).
- Saved month-over-month changes for every monthly metric, and a saved gap between our MRR and Stripe's figure (`mrr_gap_vs_stripe`).
- The metric names in `packages/ai/src/facts/catalogue.ts`, or a mapping to them.

Later sections of this page are added by the chunks that need them: the model client and streaming route (S11.2), conversations and limits (S11.5), the checker log (S11.3) and memory (S12).
