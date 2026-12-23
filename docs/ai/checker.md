# The number checker

Back to [AI CFO](README.md) · code: `packages/ai/src/checker/` · tests: `packages/ai/src/checker/check.test.ts`

Block S11.3. Every number in a drafted answer is checked before anything is shown to the founder. The model's draft is never shown; only text that passed the checker can be streamed (`CheckedText`, ADR-0091). Rewritten in stabilization ST5 (19 Nov 2026) to use the engine's units and to close two holes the audit found.

## A number passes when it is one of these

1. **A fact from this conversation's tool results**, at the precision the rounding rules below allow, and about what its sentence talks about.
2. **A number the founder typed** in this conversation.
3. **A number the founder stated in a memory**, in a sentence that says so ("you told me", "your plan").
4. **On the allow-list:** a list marker ("1."), a number inside words from the books (below), part of a run, fact or row id, the run's own "data as of" and "last synced" dates and time, or the month or day a saved figure applies to ("as of December 4, 2026", "in November 2026").

**Which figures an answer uses.** The facts the checker matches are the answer's cited facts: its tiles, the records behind its headline number, its next step and its "how sure" line come from them. A date cites a fact only when the date is the figure itself (the cash-out month, "November 2027"). A date that only says when a figure applies passes through the allow-list and cites nothing. Until 5 Dec 2026 it cited the first saved figure with that date, and in a follow-up that was often a figure from an earlier answer, so the card showed it as a tile (`packages/ai/src/pipeline/followup.test.ts`).

**Numbers inside words from the books (SEC5.A, 23 Dec 2026).** Anyone can write anything in a memo, so its number is a quotation, never the company's figure:

| The words from the books                                           | Accepted                                   |
| ------------------------------------------------------------------ | ------------------------------------------ |
| Any text with words in it: `Deposit of $500 for March`             | inside quotation marks, exactly as written |
| A plain name with a bare number: `Studio 54`, `Invoice 4411`       | with or without quotation marks            |
| Nothing but a figure: `99 months`, `$9,400,000`                    | never                                      |
| A sentence our own rules wrote from saved figures (an action item) | repeated in full                           |

Anything else fails the draft. The pipeline asks the model to write again once, naming each failing number. If that fails too, the founder gets "I don't have that yet" with what is missing. Every failure is logged for the admin console: the first draft and the rewrite (S11.3.4).

## Units (the engine's, exactly)

| Fact unit                                                             | Written as   | Example                    | Matching rule                                                           |
| --------------------------------------------------------------------- | ------------ | -------------------------- | ----------------------------------------------------------------------- |
| `cents`                                                               | money        | 73,646,149 → "$736,461.49" | Rounded half away from zero to the written precision                    |
| `bp` (shares: churn, concentration)                                   | a percentage | 1,731 → "17.3%"            | Rounded to the written precision                                        |
| `ppm` (growth rates)                                                  | a percentage | 184,017 → "18.4%"          | ÷ 100 to basis points, then rounded                                     |
| `months_x100` (runway)                                                | months       | 979 → "9.79 months"        | **Cut down, never rounded up**: "9.7" and "9" pass, "9.8" and "10" fail |
| `count`                                                               | a number     | 12                         | Exactly, or rounded when written with a K or M                          |
| `count` of months (a metric ending in `_months` or `months_from_now`) | months       | 13 → "13 months"           | Exactly. Only these counts can stand for a duration                     |
| `yyyymm`                                                              | a month      | 202711 → "November 2027"   | Every part written (month, year) must match                             |

## Two rules added in ST5

**Precise enough.** A rounded number must keep at least two significant figures of its fact. Rounding money to the dollar and percentages to one decimal is always fine. So for cash of $736,461.49:

- passes: "$736K", "$740K", "$0.74M";
- fails: "$0.7M", "$1M", "about $1 million".

**About the right thing.** A number is matched only to facts in the families its sentence talks about:

| Family    | Words that name it                                 | Metrics                                                              |
| --------- | -------------------------------------------------- | -------------------------------------------------------------------- |
| runway    | runway, run out, lasts, cash-out                   | `current_runway_months`, `projected_runway_*`                        |
| burn      | burn, spend, spending, cost, expense               | the four burns, their drivers, the six-month average                 |
| cash      | cash, bank, balance                                | `available_cash`, `forecast_ending_cash`, `lowest_projected_balance` |
| revenue   | MRR, ARR, recurring, revenue, income, subscription | MRR and its movements, ARR, income, Cash Revenue                     |
| churn     | churn                                              | the churn rates                                                      |
| customers | customer(s)                                        | `active_customers`                                                   |
| growth    | growth, growing, grows                             | `growth_*_raw`, the growth caps                                      |

A sentence that names no family may use any fact. Facts with no family (record amounts, rules, decisions) are always candidates. This is what stops "Runway is 10 months" from borrowing a customer count of 10. The audit found exactly that hole.

## What the prompt tells the model

The system prompt (`packages/ai/src/prompts/system.v1.md`) gives the same rules in plain words:

- money may be rounded to the dollar, or to K or M, keeping two significant figures;
- percentages may be rounded to one decimal;
- runway is given with two decimals and may be cut down, never rounded up.
