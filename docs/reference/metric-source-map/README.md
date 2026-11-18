# Metric Source Map (export)

Back to the [reference index](../README.md).

The Metric Source Map is the owner's workbook that says, metric by metric, which stored data a number may use, the formula, the edge cases and a test. It is the replacement for the old "only three files may feed a number" rule (owner's answer to Q1). This folder holds one markdown file per sheet, taken from a text export of the workbook made on 13 Nov 2026. The content is kept as written; nothing is summarised or corrected.

The original `StratiqAI_Metric_Source_Map.xlsx` stays on Arnav's laptop and in Drive. It has not been edited since the questionnaire answers arrived.

## Which document wins

**Where the map and the owner's questionnaire answers differ, the questionnaire answers win (locked decision L13, 14 Nov 2026).** The map was written without the answers folded in. Where the plan and either of them differ, the plan wins.

The seven known differences (map says → answers say, answers win):

| # | Topic | Map | Questionnaire answer (wins) |
|---|---|---|---|
| 1 | MRR | Active subscription items at period end; invoices only where history is incomplete; discounts open (D5) | Recurring invoice lines per subscription period, net of discounts (Q2) |
| 2 | Forecast starting point | Latest complete cash month | Average of the last 3 complete months (Q3) |
| 3 | Growth cap | One cap, "e.g. ±20%" | 20% a month for months 1–12, 10% for months 13–24 (Q9) |
| 4 | Burn | Cash burn and Net cash burn rows carry two competing definitions (D1, D2, D3 open) | Four fixed names with one meaning each (Q7); closes D1 and D3, settles D2's card-payment treatment |
| 5 | Projected runway | Three variants (D6 open) | First month projected cash reaches zero (Q3); closes D6 |
| 6 | Scenario inputs | "Scenario impact" is core and lists hiring date and cost | Hires and one-off purchases come after V1 (Q12) |
| 7 | CTO review | D7: CTO reviews evidence before customer data | No CTO review for V1; the sandbox test is the gate (Q5, Q14) |

Still open in the map (DEC-20 in the plan): decisions **D4, D5, D8, D9**, the short-history growth formula, and the map-only metrics (estimated cash today, cash-out date, the 30-day burn window, driver drill-down, Stripe collections and fees, tie-out checks). The [engine rules digest](../engine-rules-digest.md) sets all of this out rule by rule.

## Sheets

| File | Sheet | Rows | What it holds |
|---|---|---|---|
| [v1-metrics.md](v1-metrics.md) | V1 Metrics | 32 | Each V1 metric: definition, why, formula, inputs, scope or decision, project reference, validation |
| [live-inputs.md](live-inputs.md) | Live Inputs | 14 | QuickBooks inputs Q1–Q6 and Stripe inputs R1–R4: where finance checks them, the API to test, storage, acceptance check |
| [forecast-and-later.md](forecast-and-later.md) | Forecast and Later | 27 | Monthly forecast rules, then the later bank-only path, the later daily forecast and "design needed" items |
| [decisions.md](decisions.md) | Decisions | 9 | D1–D9: what the sources say, the proposed resolution, owner, affected area |
| [worked-checks.md](worked-checks.md) | Worked Checks | 13 | Small synthetic test cases with expected answers |
| [read-me.md](read-me.md) | Read Me | 15 | How to use the map (steps 01–05) and the sources it cites (S01–S10) |

## Notes on reading it

- **Two different "Q" codes.** In the map, Q1–Q6 are QuickBooks inputs and R1–R4 are Stripe inputs. In the owner's questionnaire, Q1–Q23 are questions. This folder uses the map's codes; the digest says which is meant each time.
- **S codes** (S01–S10) are source documents, listed in [read-me.md](read-me.md). S07 "Metrics and Decision Logic" was not read by any of the five tracks.
- **Worked Checks** holds spreadsheet formulas in its Calculated and Result columns. They are shown as written; worked by hand, all 13 rows pass.
- A machine-readable version of the map for the engine belongs in `docs/data/`, not here. This folder is the read-only export.
