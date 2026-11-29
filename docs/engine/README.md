# Engine

One page per metric: rule, inputs, edge cases and golden test. Also checks, assumptions and the back-test.

Back to the [docs index](../README.md).

## Contents

- [rules.md](rules.md): every V1 calculation, written out exactly. The engine and the answer key are both written from this page.
- [saved-run-contract.md](saved-run-contract.md): what a saved run looks like; screens read only runs and never calculate. The practice run (S2.2.6) follows it.
- [metrics/](metrics/README.md): one page per metric, generated from the metric map (`pnpm docs:metrics`).

## Principles (S8.1.4)

**Inputs.** The engine reads only the canonical (cleaned) rows in `packages/engine/src/types.ts` (`EngineInputs`), never the raw store, the network or the database. Each field it may read is listed per metric in `docs/data/metric-map.yaml`; every metric reads its rows through `guardRows`, which throws the moment an unlisted field is read (owner's Q1, S5.3.2). Money is whole cents, dates are `YYYY-MM-DD`, months `YYYY-MM`; non-USD rows and deleted rows are left out of every sum.

**Determinism.** `computeCore(inputs, { asOf })` is a pure function: the same rows and the same as-of date always give the same run. There is no clock, no randomness and no I/O inside `src/` (the import walls enforce it; only `src/test/` may read files). Every division rounds half away from zero, except runway, which rounds down so it is never overstated. Lists come out in a fixed order (by ID), so two runs can be compared row for row.

**Versions.** `RULES_VERSION` (in `src/core.ts`) names the rules a run was made with, and every run carries it. It must equal `rules_version` in `docs/data/metric-map.yaml` (a test checks). Change both together whenever a rule changes what a number is, so saved runs (S8.4) always say which rules made them.

**How to add a metric.**

1. Write the rule in plain English in [rules.md](rules.md).
2. Add the metric to `docs/data/metric-map.yaml` with the tables and fields it reads, then run `pnpm docs:metrics` (it regenerates `src/metric-map.generated.ts` and the page in [metrics/](metrics/README.md)).
3. Add its rows to the answer key (`docs/data/answer-key.csv`; how it is worked, independently of the engine, is in [answer-key.md](../data/answer-key.md)). The whole key still waits for the owner's sign-off (#207).
4. Write the failing test first: a unit test for its edge cases, and the golden test picks up its answer-key rows.
5. Build it in `src/`, reading through `guardRows`, and emit its rows from `src/result-rows.ts`.
6. If it changes an existing number, bump `RULES_VERSION` and `rules_version` together.

**Front door.** Everything another package needs comes from `@stratiq/engine` (`src/index.ts`): `computeCore`, `coreResultRows`, `RULES_VERSION` and the input types. Screens never import the engine; they read saved runs (rule 6, the import walls).

## The engine core (S8 chunk A, 29 Nov 2026)

The overnight run built the engine core ahead of plan order. It was rescued and fixed in stabilization ST5 (19 Nov 2026), parked on `parked/s8-engine-core`, and brought back in S8 chunk A, file by file. Chunk A then added only two things: the P&L check now also compares net income with QuickBooks' own line (S8.2.5; it matches on all 24 practice months), and the core is exported from the front door.

| Built and tested                                                                                                                                                   | Not built yet (S8 work)                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cash, the P&L view, the four burns, MRR and its movements, ARR, churn, concentration, drivers, look-alike duplicates, notices, the metric-map guard on every input | Current and projected runway, the 24-month forecast, growth windows and the three scenarios (with the source-window note, ADR-0054), saved engine runs (`engine_runs` and `engine_results`), the revenue check, Stripe-style MRR (S8.3–S8.8) |

- **Golden test** (`packages/engine/src/golden.test.ts`): every row the core produces matches the independent answer key exactly. On 29 Nov it covers 1,500 of the key's 2,162 rows; the other 662 are the forecast and runway (S8.3) and the revenue check and Stripe-style MRR (S8.6).
- **Inputs match the database.** Every field in `src/types.ts` is a column of its table in `supabase/migrations/` (checked 29 Nov, after S5.2 and S7). The tables add only `synced_at` and `is_non_usd`, which the engine doesn't need: it reads `currency` itself. The payout links S7 writes to `record_links` use the same shape as `RecordLink`.
- **ST5 fixes:**
  - a test that checked an order the engine never promised;
  - a "guard is live" test that proved nothing, replaced with one that takes a field off the map and expects the run to fail;
  - uncollectible invoices count in MRR (ADR-0043, Arnav 19 Nov).
