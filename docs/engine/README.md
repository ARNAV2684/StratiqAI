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

**Front door.** Everything another package needs comes from `@stratiq/engine` (`src/index.ts`): `computeCore` (today's numbers, runway and the forecast in one run), `coreResultRows` (all of a run's rows), `computeForecast` (runway and the forecast on their own, from monthly figures), `RULES_VERSION` and the input types. Screens never import the engine; they read saved runs (rule 6, the import walls).

## The engine core (S8 chunk A, 29 Nov 2026)

The overnight run built the engine core ahead of plan order. It was rescued and fixed in stabilization ST5 (19 Nov 2026), parked on `parked/s8-engine-core`, and brought back in S8 chunk A, file by file. Chunk A then added only two things: the P&L check now also compares net income with QuickBooks' own line (S8.2.5; it matches on all 24 practice months), and the core is exported from the front door.

| Built and tested                                                                                                                                                                                                                                                                            | Not built yet (S8 work)                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Cash, the P&L view, the four burns, MRR and its movements, ARR, churn, concentration, drivers, look-alike duplicates, notices, the metric-map guard on every input. Since chunk B: current and projected runway, the 24-month forecast, the growth windows and Base, Best and Worst (below) | Saved engine runs (`engine_runs` and `engine_results`), the revenue check, Stripe-style MRR (S8.4–S8.8) |

- **Golden test** (`packages/engine/src/golden.test.ts`): every row the core produces matches the independent answer key exactly. On 29 Nov it covers 1,500 of the key's 2,162 rows; the other 662 are the forecast and runway (S8.3) and the revenue check and Stripe-style MRR (S8.6).
- **Inputs match the database.** Every field in `src/types.ts` is a column of its table in `supabase/migrations/` (checked 29 Nov, after S5.2 and S7). The tables add only `synced_at` and `is_non_usd`, which the engine doesn't need: it reads `currency` itself. The payout links S7 writes to `record_links` use the same shape as `RecordLink`.
- **ST5 fixes:**
  - a test that checked an order the engine never promised;
  - a "guard is live" test that proved nothing, replaced with one that takes a field off the map and expects the run to fail;
  - uncollectible invoices count in MRR (ADR-0043, Arnav 19 Nov).

## Runway and the forecast (S8 chunk B, 29 Nov 2026)

`src/forecast.ts`, built test-first from rules.md sections 10 and 11. It is derived: it reads no rows, only the monthly Income, Gross Burn, Cash Revenue, Cash Burn and financing outflows the core already worked out, and cash on the as-of date. `computeCore` runs it on every run (`run.forecast`); `computeForecast` runs it alone.

| Block  | What it gives                                                                                                                                                                                                         |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S8.3.1 | Current runway: cash ÷ the 6 latest complete months' average Net Cash Burn, rounded down; "not burning cash" at zero or below; fewer than 6 months still shown, marked lower confidence                               |
| S8.3.2 | The growth windows (3 months, 6 months, full history), the starting values R0 and O0 from the 3 latest months, financing in the baseline, and the 24-month roll-forward (part-month rule for month 1)                 |
| S8.3.3 | The caps: 20% for months 1–12, 10% for months 13–24, both ways; every month records the raw rate, the cap, the rate used and whether it was capped                                                                    |
| S8.3.4 | Projected runway (the first month at or below zero, ADR-0053), "more than 24 months" or "out of cash now"; the lowest projected balance and its month; the cash-flow-positive month                                   |
| S8.3.5 | Base (the 6-month window, or full history under 6 months or when that window gives no rate, S8.5.4), Best and Worst (the best and worst windows); each records the window behind its revenue and cost rate (ADR-0054) |
| S8.3.6 | Confidence: months 1–12 standard, 13–24 lower; under 6 months every month lower with a warning; the label carries the months of history, whether a rate was capped and the financing per month                        |

- **Golden test:** every runway and forecast row of the answer key matches to the cent (611 rows). The golden test now covers 2,111 of the key's 2,162 rows; the 51 left are the revenue check and Stripe-style MRR (S8.6, chunk E), and the test fails if any other row goes missing.
- **Edge cases** (`src/forecast.test.ts`, the cases Arnav chose on 29 Nov): the caps switching at months 12 and 13, cash reaching exactly zero, out of cash already, the month already under way, under 6 months of history, and cash that dips to zero and recovers.
- **Not here:** Custom and the hire input (S8.8.7, S10), saved runs (chunk C).

## Saved runs (S8 chunk C, 29 Nov 2026)

Calculate once, save it, let everything else read it.

- **Filed by ID, name shown** (Arnav, 29 Nov). A keyed result carries its row's ID after the first colon (`expense_by_vendor:qb:vendor:56`, `expense_by_vendor:none` for "no vendor"), and every result has a `label`: the name a screen shows. Two customers or vendors with the same name no longer overwrite each other. The answer key changed the same way; its 2,162 values are the same as before.
- **The tables** (`supabase/migrations/…_engine_runs.sql`, S8.4.1–S8.4.3):
  - `engine_runs`, one per run: what started it, the as-of date, the sync runs it read, the rules and assumptions versions, a SHA-256 of its inputs, and the reason when it failed;
  - `engine_results`, the run's numbers in the answer key's shape;
  - `result_sources`, the cleaned rows behind each number.

  No role can change or delete a saved row (only removing a company takes its runs with it). `save_engine_run` writes a run with everything in one transaction. `latest_engine_run` is the newest run that succeeded, so a failed run keeps the previous one (S8.4.5). Columns: [dictionary](../data/dictionary.md#saved-engine-runs-s84).

- **The loader** (`packages/jobs/src/engine/load.ts`, S8.1.3) reads each cleaned table with only the fields the metric map lists. On the practice company, what it reads gives the same numbers as the golden test's files.
- **The run job** (`packages/jobs/src/engine/run.ts`, S8.4.4) loads, works everything out once, fingerprints the inputs and saves.
  - It runs after every successful sync: the first load, the nightly sync and "Refresh now" (Arnav, 29 Nov: "Yes, straight away").
  - A failure is saved with where it failed and no results (never an error's own text, which can quote a figure); a run the database refuses to save is saved as a failed run after the job's last retry (Arnav: "Save it as a failed run"); the High item it raises comes in S13 (Arnav: "Record it now, alert in S13").
- **Tracing.** A number read from the books has its rows in `result_sources`. A number worked out from other numbers (net income, churn, runway, the forecast) is traced through its parent numbers, named by the metric map's `derived_from` (Arnav, 29 Nov: "Through their parent numbers"); the drill-down that follows the chain is S8.7.2.
- **Tests** (Arnav: "Answer key, database, job"):
  - the golden test (keys and labels);
  - pgTAP `0016_engine_runs` on CI's throwaway database (saved together, never changed, the latest run, who reads and who writes) and the `0011` sweep;
  - the loader and the job on a pretend database.
