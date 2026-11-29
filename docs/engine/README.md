# Engine

One page per metric: rule, inputs, edge cases and golden test. Also checks, assumptions and the back-test.

Back to the [docs index](../README.md).

## Contents

- [rules.md](rules.md): every V1 calculation, written out exactly. The engine and the answer key are both written from this page.
- [saved-run-contract.md](saved-run-contract.md): what a saved run looks like; screens read only runs and never calculate. The practice run (S2.2.6) follows it.
- [metrics/](metrics/README.md): one page per metric, generated from the metric map (`pnpm docs:metrics`).

## The engine core (S8 chunk A, 29 Nov 2026)

The overnight run built the engine core ahead of plan order. It was rescued and fixed in stabilization ST5 (19 Nov 2026), parked on `parked/s8-engine-core`, and brought back in S8 chunk A, file by file and unchanged.

| Built and tested                                                                                                                                                   | Not built yet (S8 work)                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cash, the P&L view, the four burns, MRR and its movements, ARR, churn, concentration, drivers, look-alike duplicates, notices, the metric-map guard on every input | Current and projected runway, the 24-month forecast, growth windows and the three scenarios (with the source-window note, ADR-0054), saved engine runs (`engine_runs` and `engine_results`), the revenue check, Stripe-style MRR (S8.3–S8.8) |

- **Golden test** (`packages/engine/src/golden.test.ts`): every row the core produces matches the independent answer key exactly. On 29 Nov it covers 1,500 of the key's 2,162 rows; the other 662 are the forecast and runway (S8.3) and the revenue check and Stripe-style MRR (S8.6).
- **Inputs match the database.** Every field in `src/types.ts` is a column of its table in `supabase/migrations/` (checked 29 Nov, after S5.2 and S7). The tables add only `synced_at` and `is_non_usd`, which the engine doesn't need: it reads `currency` itself. The payout links S7 writes to `record_links` use the same shape as `RecordLink`.
- **ST5 fixes:**
  - a test that checked an order the engine never promised;
  - a "guard is live" test that proved nothing, replaced with one that takes a field off the map and expects the run to fail;
  - uncollectible invoices count in MRR (ADR-0043, Arnav 19 Nov).
