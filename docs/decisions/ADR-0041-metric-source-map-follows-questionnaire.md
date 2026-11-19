# ADR-0041 · The Metric Source Map follows the questionnaire on seven points

- **Plan ID:** S5.1.1 (DEC-20)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.1)

## Context

The Metric Source Map (13 Nov 2026) and the owner's questionnaire answers (12 Nov 2026) differ in seven places. Locked decision L13 ([ADR-0014](ADR-0014-engine-rules-follow-questionnaire.md)) says the questionnaire wins. The map itself had not yet been brought in line. The differences are listed in the [engine rules digest](../reference/engine-rules-digest.md), in the tables marked "Differs".

## Decision

The repo's map follows the questionnaire on these seven points:

1. **MRR** comes from subscription invoice lines, net of discounts, recurring only, annual plans ÷ 12 (OQ2). It does not come from subscription snapshots (Map V1 "MRR").
2. **The forecast starts** from the average of the last 3 complete months (OQ3), not from the latest month.
3. **Growth caps** are 20% for forecast months 1–12 and 10% for months 13–24, in both directions (OQ9).
4. **Four burns**, with the Q7 names and definitions: Gross Burn, Cash Burn, Operating Net Burn, Net Cash Burn (OQ7). Other Expenses are always left out of Gross Burn. This closes Map D1, D2 (card treatment) and D3.
5. **Projected runway is the headline**: the first month projected cash reaches zero (OQ3). There is no cash floor (OQ12). Current runway sits beside it. This closes Map D6.
6. **Scenario inputs** are growth and caps only (OQ12). Custom shows on the chart only (OQ13). No hires or one-off purchases in V1.
7. **The sandbox test is the gate** for the QuickBooks ledger approach (OQ5). It replaces the CTO review in Map D7.

## Why

- L13 already settles the order of authority. This ADR applies it point by point so nobody has to compare two documents.
- One map with one answer per metric is what the engine and the answer key are written from.

## Consequences

- The repo's machine-readable map is `docs/data/metric-map.yaml`. It carries the seven points above.
- The reference copy under `docs/reference/metric-source-map/` is left as received. It is history, not the rule.
- The exact wording of each rule is in [`docs/engine/rules.md`](../engine/rules.md).
- The map's remaining open items (D4, D5, D8, D9 and the map-only metrics) are closed in [ADR-0042](ADR-0042-d4-dates-cash-anchor-stale-data.md) to [ADR-0048](ADR-0048-short-history-growth-and-runway.md).
