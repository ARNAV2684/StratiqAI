# Engine

One page per metric: rule, inputs, edge cases and golden test. Also checks, assumptions and the back-test.

Back to the [docs index](../README.md).

## Contents

- [rules.md](rules.md): every V1 calculation, written out exactly. The engine and the answer key are both written from this page.
- [health-badge.md](health-badge.md): the "Revenue vs spending" badge (green, amber, red by Base-case runway), `healthBadge`.
- The Visual Lab's six charts (on Revenue, Health Check, Spending and the Decision Lab since 10 Dec 2026; a thousand futures is set aside), "When to start raising" and "customers to break even": [rules.md section 22](rules.md), `visual-lab.ts`. Worked out from a saved run when a page is drawn; nothing is saved.
- [saved-run-contract.md](saved-run-contract.md): what a saved run looks like; screens read only runs and never calculate. The practice run (S2.2.6) follows it.
- [metrics/](metrics/README.md): one page per metric, generated from the metric map (`pnpm docs:metrics`).
- [differences.md](differences.md): why our number may differ from Stripe or QuickBooks, in plain English, for founders, the app and Nova (S8.6.3).
- [backtest.md](backtest.md): the back-test (S8.5.3): the forecast made as of 19 May 2026 against what happened.
- [checks.md](checks.md): the check catalogue (S13.1.5): every High, Medium and Low item the watch raises, and what it reads.
- [assumptions.md](assumptions.md): the what-if and decisions model (S10.4.3): what a founder may change, trial runs, saving with a reason, versions, the history, and how Custom stays chart-only. Its store is [below](#the-what-if-and-decisions-store-s10-chunk-b-30-nov-2026).
- [Northstar's notes](../../fixtures/northstar/notes.md): the sample company with planted problems, and how the engine flags each one (S8.5.2).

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
6. If it is worked out from other numbers rather than read from rows, name its parents in `src/lineage.ts` (`resultParents`), so the drill-down can follow it; `src/lineage.test.ts` fails for a non-zero number that leads nowhere.
7. If it changes an existing number, bump `RULES_VERSION` and `rules_version` together.

**Front door.** Everything another package needs comes from `@stratiq/engine` (`src/index.ts`): `computeCore` (today's numbers, runway and the forecast in one run), `coreResultRows` (all of a run's rows), `computeForecast` (runway and the forecast on their own, from monthly figures), `RULES_VERSION` and the input types. Screens never import the engine; they read saved runs (rule 6, the import walls).

## The engine core (S8 chunk A, 29 Nov 2026)

The overnight run built the engine core ahead of plan order. It was rescued and fixed in stabilization ST5 (19 Nov 2026), parked on `parked/s8-engine-core`, and brought back in S8 chunk A, file by file. Chunk A then added only two things: the P&L check now also compares net income with QuickBooks' own line (S8.2.5; it matches on all 24 practice months), and the core is exported from the front door.

| Built and tested                                                                                                                                                                                                                                                                            | Not built yet (S8 work)                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Cash, the P&L view, the four burns, MRR and its movements, ARR, churn, concentration, drivers, look-alike duplicates, notices, the metric-map guard on every input. Since chunk B: current and projected runway, the 24-month forecast, the growth windows and Base, Best and Worst (below) | Saved runs came in chunk C, the matching and the read API in chunk E, the competitor-study facts in chunk F (below) |

- **Golden test** (`packages/engine/src/golden.test.ts`): every row the core produces matches the independent answer key exactly. On 29 Nov it covers 1,500 of the key's 2,162 rows; the other 662 are the forecast and runway (S8.3) and the revenue check and Stripe-style MRR (S8.6).
- **Inputs match the database.** Every field in `src/types.ts` is a column of its table in `supabase/migrations/` (checked 29 Nov, after S5.2 and S7). The tables add only `synced_at` and `is_non_usd`, which the engine doesn't need: it reads `currency` itself. The payout links S7 writes to `record_links` use the same shape as `RecordLink`.
- **ST5 fixes:**
  - a test that checked an order the engine never promised;
  - a "guard is live" test that proved nothing, replaced with one that takes a field off the map and expects the run to fail;
  - uncollectible invoices count in MRR (ADR-0043, Arnav 19 Nov).

## Runway and the forecast (S8 chunk B, 29 Nov 2026)

`src/forecast.ts`, built test-first from rules.md sections 10 and 11. It is derived: it reads no rows, only the monthly Income, Gross Burn, Cash Revenue, Cash Burn and financing outflows the core already worked out, and cash on the as-of date. `computeCore` runs it on every run (`run.forecast`); `computeForecast` runs it alone.

| Block  | What it gives                                                                                                                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S8.3.1 | Current runway: cash ÷ the 6 latest complete months' average Net Cash Burn, rounded down; "not burning cash" at zero or below; fewer than 6 months still shown, marked lower confidence                                    |
| S8.3.2 | The growth windows (3 months, 6 months, the last 12 changes, full history), the starting values R0 and O0 from the 3 latest months, financing in the baseline, and the 24-month roll-forward (part-month rule for month 1) |
| S8.3.3 | The caps: 20% for months 1–12, 10% for months 13–24, both ways; every month records the raw rate, the cap, the rate used and whether it was capped                                                                         |
| S8.3.4 | Projected runway (the first month at or below zero, ADR-0053), "more than 24 months" or "out of cash now"; the lowest projected balance and its month; the cash-flow-positive month                                        |
| S8.3.5 | Base (the last 12 monthly changes, or every change under 13 months of history, ADR-0111), Best and Worst (the best and worst windows); each records the window behind its revenue and cost rate (ADR-0054)                 |
| S8.3.6 | Confidence: months 1–12 standard, 13–24 lower; under 6 months every month lower with a warning; the label carries the months of history, whether a rate was capped and the financing per month                             |

- **Golden test:** every runway and forecast row of the answer key matches to the cent (611 rows). The golden test now covers 2,111 of the key's 2,162 rows; the 51 left are the revenue check and Stripe-style MRR (S8.6, chunk E), and the test fails if any other row goes missing.
- **Edge cases** (`src/forecast.test.ts`, the cases Arnav chose on 29 Nov): the caps switching at months 12 and 13, cash reaching exactly zero, out of cash already, the month already under way, under 6 months of history, and cash that dips to zero and recovers.
- **Not here:** saved runs (chunk C). Custom's hire input came in chunk F (S8.8.7, below); the rest of Custom is S10's.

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

## The tests that prove it (S8 chunk D, 29 Nov 2026)

Built test-first at the seams Arnav chose on 29 Nov.

- **Northstar** (S8.5.2, "Each mistake + its MRR"): the Drive sample company, built from the Drive files by `pnpm fixtures:northstar` into `fixtures/northstar/canonical/`. `src/northstar.test.ts` runs the engine on it and checks each planted problem is flagged while the numbers stay as the books say. Every expected figure is read off the Drive files. The problems, how each is flagged, what was found along the way and every cleaning choice: [Northstar's notes](../../fixtures/northstar/notes.md).
  - 56 of the 58 broken QuickBooks amounts are broken running balances. Subscription Revenue's first line is caught by the profit and loss tie-out. A/R's first line has no earlier balance to check it against, so no warning names it.
  - The purchases paid twice and the failed $3,500 payment are look-alikes, still counted.
  - Cash stays below zero from March 2026: "out of cash now".
  - MRR and its movements equal the sample's own sheet in all 12 months.
- **Possible double refunds** (rules.md section 14, "Add that check now"): a Stripe refund that a bank payment out of exactly its amount, at most 10 days away, repeats. Flagged and still counted (`CoreRun.doubleRefunds`, rows `possible_double_refund_pairs` and `possible_double_refund:<refund ID>`). It flags Northstar's $500; the practice company has none.
- **The back-test** (S8.5.3, "Cash, money in, money out"): `computeBacktest` runs the engine as of a past day and as of today, and compares each finished forecast month. Method and results: [backtest.md](backtest.md); a test keeps the page equal to the engine.
- **The rule tests** (S8.5.4, "The core five", `src/properties.test.ts`): fast-check tries 4,200 made-up companies on every test run:
  1. a cost paid today never makes runway longer;
  2. more cash never makes it shorter;
  3. the caps always hold;
  4. Best is never below Base, and Base never below Worst;
  5. non-dollar rows never change a total.
- **What the rule tests found:** Base could end up above Best, or below Worst, when a company's last 6 months gave no growth rate but its full history did. On Arnav's "Base falls back to full history" it now does (rules.md section 11); the rules version is `2026.11.29-1` ("Yes, mark the new rules"). No practice number changed.

## Matching Stripe and QuickBooks, and the read API (S8 chunk E, 30 Nov 2026)

Built test-first at the seams Arnav chose on 30 Nov ("Answer key, Northstar, database"; "Yes, both").

- **Our MRR against Stripe's** (S8.6.1, `src/matching.ts`): Stripe-style MRR on the as-of date and every cent of the gap to ours, per subscription, with its reason: a discount, a price that differs from the last invoice, no invoice yet, or ended. The parts add up to the gap. Rows `stripe_style_mrr`, `stripe_mrr_gap` and `stripe_mrr_gap_<reason>:<subscription ID>` (label: the customer).
- **Revenue against QuickBooks'** (S8.6.2): per complete month, the gap, a warning over 10%, and its reason (annual plan, one-off charges, timing), saved with every run; the Medium item is S13's ("Record it now, alert in S13").
- **The plain-English page** (S8.6.3): [differences.md](differences.md).
- **Golden test:** every one of the answer key's 2,164 rows matches, and none is left out. The answer key works the gap's parts out on its own.
- **Northstar:** Atlas Robotics (−$600) and Delta Commerce (+$500) explained.
- **Where a number comes from** (`resultParents`, `src/lineage.ts`): the numbers a result is worked out from. On the practice company and Northstar every non-zero number reaches source rows.
- **The read API** (S8.7.1, S8.7.2, `@stratiq/db/engine-runs`): `latestRun`, `resultFor`, `series`, `scenarioValues`, `scenarioSeries`, `keyedResults` and `drillDown` (the numbers a result is made from, and one page of its cleaned rows at a time; Arnav: "One page at a time"). Tested on a pretend database holding the practice run.
- **Scoped by company** (S8.7.3): every read names the run's company; `engine_result_sources_page` runs with the caller's rights; pgTAP `0017_engine_reads` proves a member only ever reads their own company.
- **Changes during the day:** a Stripe webhook rebuild and a QuickBooks change notification each ask for an engine run labelled `webhook` (Arnav: "Yes, with the 2-minute wait", "Its own label").
- **Not here:** the founder's alerts (S13); the mapping onto the screens' `RunReader` with its facts (S8.8, S9).

## The competitor-study facts (S8 chunk F, 30 Nov 2026)

Built test-first at the seams Arnav chose on 30 Nov ("Answer key + made-up cases"). The rules are [rules.md](rules.md) sections 15–20; the facts are saved as more result rows in each run ("With the run's numbers"), so nothing in the database changed.

- **Insights** (S8.8.4, `src/facts.ts`): spending (the last two complete months, by vendor) and revenue (the month under way against the last complete one, by customer, in flight), each with its total, change, share and top 4 movers.
- **Good news** (S8.8.5): every plan whose MRR rose, every vendor whose cost fell, and per customer the cash paid yearly plans brought forward, ranked by size ("All of them, biggest first"); S13 decides which become items.
- **AI and cloud spend** (S8.8.6): vendors grouped by name from the list in rules.md section 17 ("The five plus common ones"), per month; a view only.
- **The track record** (S8.8.1): Base replayed at the end of each past month, its cash three months on against the bank ("Real cash 3 months on"); the practice company has 18 hits of 21 calls. Method: [track-record.md](track-record.md).
- **The hire input** (S8.8.7, `computeCustomForecast` in `src/forecast.ts`): Custom's trial roll-forward with hire lines, added on top of costs from each start month, never grown or capped; a start in the past counts from month 1 and is marked ("Count it from next month"). Custom is not saved; S10 calls it.
- **Evidence counts and honest states** (S8.8.2, S8.8.3, `@stratiq/db/engine-runs`): `evidenceCounts`, `runEvidence` and `resultStatus` work them out when a number is read, from the saved run. `evidenceCounts` first works out in memory every number the chain could reach (`resultParents`), then reads those metrics' saved numbers and source lists in one go each (`results` with `metrics`, `sourcesOfMetrics`): four reads for a runway answer, which had taken 366 one after another (about 2 minutes from a laptop; fix, 10 Dec 2026). A source without `sourcesOfMetrics` is still read one number at a time.
- **Golden test:** every one of the answer key's 2,305 rows matches, and none is left out. The answer key works each new fact out on its own (141 new rows). No existing number changed, so the rules version stays `2026.11.29-1`.
- **Made-up companies** (`src/facts.test.ts`, `src/hires.test.ts`, the read API's tests): planted movers, plans, costs and annual plans, planted AI and cloud vendors (whole words only), the track record's 10% edge, the four hire cases, and a test per honest state.

## The what-if and decisions store (S10 chunk B, 30 Nov 2026)

The database half of S10.1.1, S10.1.2 and S10.1.4, built from [assumptions.md](assumptions.md) on Arnav's go ("Yes, start it now", chunk B only). Nothing reads or writes it yet: the rules and trial runs are chunk C, saving with a reason and the read API chunk D.

- **The tables** (`supabase/migrations/…_assumptions_and_decisions.sql`):
  - `assumption_sets`, each saved version of a company's what-if choices: version 1, 2, 3 … (one above the last, checked on insert), when it took effect, the two growth rates and the two caps in ppm (empty = follow Base, the standard caps), the hire lines (`people`, `monthly_cost_cents`, `start_month`; the shape the engine can work with), the reason (required) and who saved it;
  - `decision_events`, the decisions history: `assumptions_saved` (its version, the `custom_saved` run its save made, the inputs that changed by name, never their values, and Nova's prediction), `item_dismissed` (ready for S13.2.5) and `bank_account_confirmed` (the QuickBooks account and the yes or no). Each kind fills its own columns; one entry per version.
- **Never changed, deleted or emptied**, by any role (the server's own key may only add and read); only removing a company takes them with it. Columns: [dictionary](../data/dictionary.md#what-ifs-and-decisions-s101).
- **Who.** Members of the company read both; staff only with an open break-glass access. Only the server's own key writes. The database checks that the person named as saving a what-if or confirming a bank account is the company's owner or an admin (Arnav, 30 Nov: "Owner and admins"), through `private.person_has_role`, which takes the person's ID because the server's key has no login of its own. Who may dismiss an item is S13's to settle; for now any member of the company.
- **The audit log** (S10.1.4). Every new row writes an entry through the accounts tables' row trigger: who (the person the server names in `x-sq-actor`, which must be the person the row names, so the two never disagree), what, which row and when. It never holds a reason, a rate, an amount or a prediction.
- **A saved what-if line** (loose end 1). `engine_results.scenario` now takes `custom`, but only for the forecast's own numbers (the ones Base, Best and Worst have, plus `forecast_hire_cost` per month). The database refuses any other metric (`engine_results_custom_forecast_only`), so a what-if can never land on a card. The list is `CUSTOM_RESULT_METRICS` in `packages/db/src/decisions`.
- **The limits** a founder's inputs must keep (rates, caps, hire lines, the reason's length) are the server's (S10.1.3, chunk C), proposed in [assumptions.md](assumptions.md) until Arnav settles them in Wave 3. The database refuses only what can't be worked out.
- **Tests** (Arnav, 30 Nov: "All five below", on GitHub's throwaway database):
  - pgTAP `0018_assumptions_and_decisions`: other companies can't see it, nothing can be changed or deleted, only the owner or an admin can be named, every row has its audit entry with no values in it, and `custom` holds only forecast numbers; plus the hire-line shape, version order and each kind's columns. The `0011` sweep covers both tables.
  - `packages/db/src/decisions/store.test.ts` (local): the code's lists equal the migration's, and every forecast number the engine saves for Base may be held by `custom`.

## The rules and trial runs (S10 chunk C, 30 Nov 2026)

S10.1.3, S10.6.4, S10.2.1, S10.5.1 and the backend half of S10.6.6, on Arnav's "Yes, start chunk C", tested at his seams ("All four below").

- **What a founder may change** (`checkWhatIf` in `@stratiq/db/decisions`): revenue growth, expense growth, the two caps and up to 5 hire lines. An input left out follows Base. Everything else is refused, every problem listed at once in plain words: no cash floor, no "make this my Base", no change to Base, Best or Worst, no other key. The limits are the design's **proposals** (`WHAT_IF_LIMITS`: growth −50% to +50%, caps 0% to 50%, 1–50 people a line, $0–$100,000 each, a reason of 3–500 characters) until Arnav settles them in Wave 3. `checkReason`, `checkBankAccountConfirmation` and `mayDecide` (owner and admins) are there for chunk D's save.
- **Custom's two caps** in the engine (`CustomInputs.capFirstYearPpm`, `capSecondYearPpm`; rules.md section 11). Base, Best and Worst keep the standard caps.
- **Trial runs** (`trialRun`): the what-if on the latest saved run's figures, worked out in memory, nothing written. The figures are read once per run and kept in memory (a run never changes). The run's saved months must match its month count, or the trial refuses rather than draw a wrong line.
- **Every run redraws the saved what-if** (Arnav: "Redraw on new numbers"): the run job reads the newest version (`savedWhatIf`), works the line out inside the same run (`computeCore(inputs, { asOf, custom })`), and saves it under `custom` with each month's `forecast_hire_cost`. The run's assumptions version becomes `L13-L14+custom.v<n>`. **A what-if never holds a run back:** if it can't be read, or the engine can't work it out (far beyond the limits), the run is saved without its line, as if none were saved, and labelled `L13-L14`.
- **Drill-down:** `custom` rows lead to their parents like `base` rows; a what-if month's net burn also leads to its hire cost; the what-if's own inputs lead to nothing in the books.
- **Tests:**
  - `custom-caps.test.ts`: hand-worked caps;
  - `custom-run.test.ts`: 200 what-ifs on the practice company and 2,000 made-up companies, with and without hires, where every number except the what-if's own line is identical to a run with no what-if;
  - `rules.test.ts`: the allowed list, its edges and every refusal message (names like `__proto__` refused too, at most 10 unknown names echoed, minus zero turned into zero);
  - `trial.test.ts`: a trial equals the full run's line for 100 what-ifs, and a typical trial after the first takes under 50 ms;
  - `what-if.test.ts`: the run job redraws the newest version and labels the run; a what-if that can't be read or worked out leaves the real run whole;
  - `lineage.test.ts`: the what-if line's parents.
- **Not here:** the save itself, Nova's prediction and the decisions read API (chunk D, below); the page that calls a trial run (Wave 3).

## Saving with a reason, and the decisions read API (S10 chunk D, 30 Nov 2026)

S10.2.2, S10.6.3 and S10.4.2, on Arnav's "Yes, start chunk D", tested at his test points ("All five below"). Backend only: the editor and the history screens that call it are Wave 3.

- **The save, all or nothing** (`save_custom_change`, migration `20261130154613`, in the cloud since 30 Nov on Arnav's "Yes, apply it"): in one transaction, the next version (`assumption_sets`), the run the save made (`save_engine_run`, trigger `custom_saved`, labelled `L13-L14+custom.v<n>`) and the history entry (`decision_events`, `assumptions_saved`) with the reason and the names of the inputs that changed from the version before. Only the server's own key calls it, and it must name the person in its `x-sq-actor` header (a save without one is refused); the person must be the owner or an admin. Two saves of one company wait for each other; the one that finds its version number taken is refused with code `40001`, and the server tries once more.
- **Nova's prediction** (S10.6.3): read by the database from the run the save made, never sent by the server, so it is always that run's own answer: the as-of date, then for the what-if line and for Base the runway status, its month and months from now, and the lowest balance with its month (Base empty when the books are too short for it). Never changed afterwards.
- **The server's save** (`saveWhatIf` in `packages/jobs/src/engine/save-what-if.ts`, with `saveWhatIfDeps(db)`): checks the person (owner or admin), the what-if and the reason (chunk C's rules), that something changed since the version in use, or from Base when none is saved (proposed), and that there are numbers to draw on; every refusal is answered in plain words and written to the audit log (`what_if.save_refused`: which checks failed, never what was typed). Then it runs the **full engine on today's data**, exactly as a nightly run would with that version saved, so the cards don't move when it becomes the latest run. After one clash it saves on the next number and says which version it was saved after (`savedAfterVersion`), unless the other person saved the very same choices; a second clash answers "Someone just saved a change. Reload to see it, then try again." Only the save's own `40001` counts as a clash: any other database refusal is an error, never retried.
- **The read API** (`decisionReads(db)` in `@stratiq/db/decisions`), for Nova (S11), S12 and the Wave 3 screens: `currentAssumptions`, `assumptionVersions`, `assumptionVersion`, `decisionEvents` (newest first, 20 at a time, by kind, with a cursor), `decisionEvent` (with its version and prediction), `predictions`, and `customSeries`, the only read that returns the what-if line. Pass the signed-in person's client; every query names the company, and a row of another company is dropped even if one came back.
- **Tests:**
  - pgTAP `0019_save_custom_change` (CI only): all four rows together; owner and admin only, the same person as the header, server key only; a taken or skipped version refused with `40001`; every refusal writes nothing; the prediction worked out by hand; the changes named; the audit entries;
  - `save-what-if.test.ts`: every check and refusal, the run's labels, the retry, and (by hand on the practice company) a flat what-if runs out of money in September 2027; every number that isn't the what-if's is identical to a run with no what-if;
  - `save-what-if-deps.test.ts`: the one database call, `40001`/`23505` as a taken version, errors naming only the code, the audit event;
  - `reads.test.ts`: each read's typed shape, the history's paging and cursor, every query naming the company.
- **Not here:** the server route the editor calls (chunk F, Wave 3, which also exports the save from `@stratiq/jobs`).

## Three figures for the screens (S10 chunk E0, 2 Dec 2026)

On Arnav's "Yes, all three now" (2 Dec, in the coordinator session), his choices "Add to the answer key" and "Complete months only", and his test points ("All three below"). Every run now saves three figures S9's screens read, so screens never work them out (rule 6). No existing number changes, so the rules version stays; no database change.

| Metric                      | Period · unit                            | What it is                                                                                                                              |
| --------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `runway_danger_cash`        | as-of · cents                            | The runway chart's danger line: 3 × the 6-month average Net Cash Burn. Unavailable when not burning cash (rules.md section 10)          |
| `mrr_growth`                | each complete month from the second · bp | MRR against the month before, half away from zero. Unavailable after a month of zero MRR (section 5)                                    |
| `forecast_lower_confidence` | each forecast month · flag               | 1 when the month is lower confidence: month 13 on, or every month under 6 months of history; once per month for every case (section 11) |

- **Where:** `src/screen-figures.ts` (the three rules), written by `coreResultRows`; three entries in the [metric map](../data/metric-map.yaml) and their [pages](metrics/README.md).
- **The answer key works them out too** (`scripts/fixtures/answer-key/build_answer_key.py`, separately from the engine): 48 new rows, 2,353 in all, no existing row changed. The golden test matches every one; the practice run (`pnpm mock-run:build`) copies them, and its facts don't move.
- **On the practice company:** the danger line is $225,647.13; MRR grew 100% in December 2024; months 13–24 (November 2027 on) are lower confidence.
- **Drill-down:** MRR growth leads to the two months' MRR, the danger line to the 6-month average Net Cash Burn, and a month's confidence flag to `history_months` (like it, a count of the calendar, not of rows).
- **Tests:** `screen-figures.test.ts` (hand-worked edge cases: no line when not burning cash, no growth after zero MRR, every month lower confidence under 6 months of history) `golden.test.ts` and `lineage.test.ts`.

## The projection spec (logic changes Chunk A, 5 Dec 2026)

Rules `2026.12.05-1`, from Anshuman's Cash-Flow Projection Logic Spec of 2 Dec ([ADR-0101](../decisions/ADR-0101-projection-spec-2-dec.md), Proposed; rules.md sections 10, 11 and 18).

- **What changed:** no forecast under 6 complete months (`forecast_status:insufficient_data`; current runway still shows); Base's growth is the whole-history average; the forecast starts from the last complete month; a raw rate over the first-year cap is flagged (`growth_{revenue,cost}_over_cap`); a case whose cash never runs out and whose money in passes money out is `cash_flow_positive`, with `cash_flow_positive_month`.
- **The answer key** works every change out on its own: 2,443 rows, and the golden test matches every one.
- **On the practice company:** Base turns cash-flow positive in October 2027 and never runs out (lowest $190,375.04 in September 2027); Best in April 2027; Worst runs out in May 2027. The track record makes 16 calls (the first from the 6th month), 16 hits. The back-test is in [backtest.md](backtest.md).
- **Tests:** `forecast.test.ts` (six months, starting values, cash-flow positive, over-cap), `properties.test.ts`, `lineage.test.ts`, `backtest.test.ts`, `golden.test.ts`.

## Base from the last 12 changes (app review chunk C, 24 Dec 2026)

Rules `2026.12.24-1`, from Anshuman's review of 23 Dec and version 2 of his projection spec ([ADR-0111](../decisions/ADR-0111-base-last-12-changes.md), Proposed; rules.md section 11).

- **What changed:** Base grows at the average of the last 12 monthly changes, for revenue and for costs. With fewer than 13 complete months it uses every change. How many it used is saved (`growth_base_changes`), so the screens say "the last 12 months" or "your 8 months of history" without working it out.
- **On the practice company:** Base runs out in October 2027, 12 months away (before: cash-flow positive by October 2027). Best turns cash-flow positive in September 2027. Worst is unchanged (May 2027).
- **Words:** no screen, email or Nova answer says money "never runs out" any more. A case that lasts the forecast reads "24+ months".
