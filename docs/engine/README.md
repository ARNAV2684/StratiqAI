# Engine

One page per metric: rule, inputs, edge cases and golden test. Also checks, assumptions and the back-test.

Back to the [docs index](../README.md).

## Contents

- [rules.md](rules.md): every V1 calculation, written out exactly. The engine and the answer key are both written from this page.
- [metrics/](metrics/README.md): one page per metric, generated from the metric map (`pnpm docs:metrics`).

## The engine core (this branch: `parked/s8-engine-core`)

The overnight run built the engine core ahead of plan order. It was rescued, fixed in stabilization ST5 (19 Nov 2026), and waits here for S8, which merges it.

| Built and tested                                                                                                                                                   | Not built yet (S8 work)                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cash, the P&L view, the four burns, MRR and its movements, ARR, churn, concentration, drivers, look-alike duplicates, notices, the metric-map guard on every input | Current and projected runway, the 24-month forecast, growth windows and the three scenarios (with the source-window note, ADR-0054), saved engine runs (`engine_runs` and `engine_results`), the revenue check, Stripe-style MRR |

- **Golden test** (`packages/engine/src/golden.test.ts`): every row the core produces matches the independent answer key exactly. At least 1,500 rows overlap today; S8 brings the rest.
- **ST5 fixes:**
  - a test that checked an order the engine never promised;
  - a "guard is live" test that proved nothing, replaced with one that takes a field off the map and expects the run to fail;
  - uncollectible invoices count in MRR (ADR-0043, Arnav 19 Nov).
