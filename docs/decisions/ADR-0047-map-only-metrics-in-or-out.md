# ADR-0047 · Map-only metrics: in or out of V1

- **Plan ID:** S5.1.3
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.3)

## Context

Some metrics appear only in the Metric Source Map. The questionnaire does not mention them, so they were not approved numbers ([digest](../reference/engine-rules-digest.md) section 19). Each needs an in-or-out call before the engine is built.

## Decision

| Metric                               | V1        | How                                                                                 |
| ------------------------------------ | --------- | ----------------------------------------------------------------------------------- |
| Estimated cash today                 | **In**    | The latest ledger balance with its date. No day-rate estimate                       |
| Cash-out date                        | **In**    | It is the projected-runway month. No separate date from current runway              |
| 30-day burn window                   | **Out**   | Months only ([ADR-0051](ADR-0051-u2-operating-net-burn-is-monthly.md))              |
| Revenue and cost driver drill-down   | **In**    | Change per customer, plan, category and vendor, month over month (S8.2.6)           |
| Stripe collections, refunds, fees    | **In**    | Supporting figures only. Never a card                                               |
| P&L and balance-sheet tie-out checks | **In**    | Run on every engine run ([ADR-0045](ADR-0045-d9-api-equivalence-tie-out-checks.md)) |
| Stripe payout reconciliation         | **Later** | Stored links only                                                                   |
| Cash-flow-positive month             | **In**    | A supporting figure                                                                 |
| Actual cash movement                 | **In**    | A test identity (the cash bridge: opening + movement = closing). Not a card         |

## Why

- A balance with its date is a fact. A day-rate estimate is a guess that would sit next to facts.
- One runway headline, one date. A second date from current runway would confuse.
- The whole engine is monthly: the 6-month average, the forecast and the caps.
- Drill-down answers "why did this change", which the chat needs.
- Tie-outs are how the ledger approach is proven.

## Consequences

- The cash card is Available Cash with its as-of date ([ADR-0042](ADR-0042-d4-dates-cash-anchor-stale-data.md)).
- Drivers use the founder's own accounts ([ADR-0044](ADR-0044-d8-account-mapping.md)). Nothing is taken from the unread source S07 (U18).
- Payout-to-deposit links are stored in S7 but no number reads them.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 2, 7, 11 and 13.

## Follow-ups

- Owner to confirm the list, the 30-day window in particular.
