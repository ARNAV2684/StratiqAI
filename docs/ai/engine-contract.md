# What the AI CFO reads from the engine

Back to [AI CFO](README.md) · the engine's rows: [`docs/data/answer-key-format.md`](../data/answer-key-format.md)

Stabilization ST5 (Arnav, 19 Nov 2026): the AI CFO's metric names and units are **exactly the engine's**. The AI never converts a unit or subtracts two numbers; it reads saved rows and writes them in words.

## Units

`cents`, `bp` (shares), `ppm` (growth rates), `months_x100` (runway, cut down), `count`, `yyyymm` (months), `flag`. Plus `date` (ISO dates the run itself carries) and `text` (quoted data from the books).

## Metrics the AI reads that the engine saves today (core) or at S8

Everything in `packages/ai/src/facts/catalogue.ts` except the list below is an engine metric name from the answer key:

- available cash;
- runway: current and projected, with the run-out month and the lowest balance and its month;
- the four burns and the six-month average;
- Cash Revenue, income, MRR, ARR, Stripe-style MRR;
- the MRR movements: new, expansion, contraction, churned;
- the churn rates, active customers, concentration;
- history months;
- `growth_revenue_raw` and `growth_cost_raw`;
- `forecast_ending_cash`.

## Still to be added by the engine (S8)

| Name                                                                      | Unit      | Why the AI needs it                                                       |
| ------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------- |
| `<metric>.change_mom`                                                     | cents     | "That is up $X from the month before." The AI may not subtract (ADR-0090) |
| `<metric>.change_mom_pct`                                                 | bp        | "(up 1.3%)"                                                               |
| The window each scenario's rates came from (`3m`, `6m`, `last12`, `full`) | text code | What Base's rate averages, in plain English (ADR-0054, ADR-0111)          |

`stripe_mrr_gap` and its parts by subscription have been saved since S8 chunk E (30 Nov 2026), so the AI reads them (`get_metric`, `get_drivers`). The scenario windows come with `get_scenarios` (S10).

Since S8.8 (#430, 30 Nov 2026) the engine saves what changed as insight facts (`insight_revenue_*`, `insight_spending_*`, with the movers) rather than a `.change_mom` per metric. Since S11.8.1 (30 Nov 2026) the engine reader files them under their metric: the spending insight as `gross_burn.change_mom` and `.change_mom_pct`, the revenue insight as `mrr.change_mom` and `.change_mom_pct`, and the movers as `get_drivers` parts ([tools](tools.md#on-the-real-saved-run-s1111-30-nov-2026)). No other metric's change is saved, so for the rest the tools say "not available yet". The practice-company fixture (`packages/ai/src/testing/practice-run.ts`) makes these in test data from answer-key values. It says so where it does, and the package code never makes them. The list is also in code as `ENGINE_TO_ADD`.
