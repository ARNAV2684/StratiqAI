# ADR-0101 · The Cash-Flow Projection Logic Spec (2 Dec 2026) in the forecast

- **Status:** Proposed. Arnav took the four recommendations below on 5 Dec 2026 ("Yes, write the plan") and gave the go for the build ("Go: Chunk A, then B"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 5 Dec 2026
- **Supersedes in part:** [ADR-0048](ADR-0048-short-history-growth-and-runway.md) (the forecast under 6 months of history) and [ADR-0054](ADR-0054-u8-u16-base-window-and-growth-basis.md) (Base's window). Their other parts stand.
- **Rules version:** `2026.12.05-1`
- **Plan:** `master-plan\LOGIC-CHANGES-PLAN.md`, Chunk A

## Context

Anshuman's _Cash-Flow Projection Logic Spec_ (2 Dec 2026) sets out how the forecast and runway are worked out from QuickBooks' P&L by month (growth) and its transactions (cash levels). Its section 8 (Worst and Best from the last 6 complete months) was built on 4 Dec (polish item 15, #483). A comparison with rules.md on 5 Dec found the rest of the spec differed from the engine in five places:

1. The spec makes no forecast under 6 complete months; the engine forecast from 1.
2. The spec's Base uses the full covered history; the engine's used the 6-month window.
3. The spec starts from the last complete month's Cash Revenue and Cash Burn; the engine used the mean of the last 3.
4. The spec says "not applicable, cash flow positive by month X" when the company turns cash-flow positive; the engine said "more than 24 months".
5. The spec flags a raw rate beyond the cap by scenario and series; the engine flagged capped months only.

It also gives a growth cap "e.g. ±20% monthly" (the engine uses 20% then 10%), calls the dashboard burn "30-day" (the engine uses calendar months), and lists five limits for user-facing caveat copy.

## Decision

Arnav, 5 Dec 2026, taking all four recommendations ("Yes, write the plan"):

- **D1 · Caps stay** 20% for months 1–12 and 10% for months 13–24 (OQ9). The spec's ±20% is an example.
- **D2 · Starting values** are the last complete month's Cash Revenue and Cash Burn, as the spec says.
- **D3 · Stripe in burn** stays the net bank deposit (ADR-0052). (For the later burn-drivers work; no change here.)
- **D4 · Operating Net Burn** stays a calendar month (ADR-0051).

Taken from the spec as written:

- **No forecast under 6 complete months.** Saved as `forecast_status:insufficient_data`; Base, Best, Worst and Custom have no line, and there is no projected runway. Current runway still shows, with its warning: it is historical.
- **Base uses the full-history window**, for revenue and for cost. The 3- and 6-month windows are still saved, for information.
- **Projected runway** gains the status `cash_flow_positive`: cash never reaches zero in the 24 months and some month has net burn below zero. Running out first still wins.
- **`growth_{revenue,cost}_over_cap`**: saved per scenario when its raw rate is beyond 20% either way.
- **The spec's five limits** are shown with the forecast and given to Nova. No number changes.
- **Current runway when not burning** reads "Cash-flow positive", with Available Cash.

## Worked example

The practice company (Fernhollow), before and after, is written in [the change's results](#results-on-the-practice-company) below.

## Why

The spec is the agreed source for the forecast (Anshuman, 2 Dec), and Arnav took it on 5 Dec. A forecast on under 6 months of growth history swings on one month; Base on the full history matches the spec's own reasoning (more months, less noise), with the ordering guard (section 8) keeping Worst ≤ Base ≤ Best.

The one-month start follows the spec, and has a known weakness: a lumpy month (an annual prepayment landing) moves the whole line's level. The rates themselves don't move, since they come from the P&L. The burn-drivers work (Part 2 of the plan) is where timing effects get labelled.

## Consequences

- Companies with under 6 complete months lose the forecast and see "Not enough history yet" instead. Current runway stays.
- Saved runs on the old rules keep their numbers. New runs carry `2026.12.05-1`.
- The practice company's forecast moves (results below), so the demo's runway dates change.
- The repo `CLAUDE.md` engine-rules lines change with this record.

## Results on the practice company

Filled in from `pnpm mock-run:build` once the engine and answer key agree.
