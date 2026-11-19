# ADR-0045 · D9: API equivalence is proven by the tie-out checks

- **Plan ID:** S5.1.2 (Map D9)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.2); the live test in spike S0.5.2 / S0.5.4

## Context

Map D9: "For the same company/date/basis/currency, match P&L totals, cash account balances and transaction classifications." The owner set the same condition: a sandbox test must show the live ledger report reproduces the totals before it drives the numbers (OQ5). This test also replaces the CTO review ([ADR-0041](ADR-0041-metric-source-map-follows-questionnaire.md), point 7).

## Decision

- The QuickBooks ledger report drives the numbers only once this holds: for the same company, dates, basis and currency, the ledger totals equal QuickBooks' own P&L and balance-sheet totals.
- The engine ships three checks:
  1. **Account roll-forward:** each line's balance equals the previous balance plus its amount.
  2. **P&L tie-out:** the ledger's monthly Income, COGS, Expenses, Other income and Other expenses equal QuickBooks' P&L totals.
  3. **Balance-sheet cash tie-out:** month-end cash equals the balance sheet's bank total.
- The checks run on every engine run. Any gap raises a High "data check failed" item. There is no tolerance: the totals must be equal.

## Why

- A one-off test proves the approach once. Checks on every run keep proving it for every company, every night.
- The P&L double-checks the ledger and never blocks the founder (OQ5): the item is raised, the numbers still show.

## Consequences

- **Passing now:** the three checks pass on the practice-company fixtures.
- **Still blocked:** the live sandbox test (spike [S0.5.2 / S0.5.4](spikes/S0.5.2-and-S0.5.4-quickbooks.md)) has not run. It needs QuickBooks sandbox access.
- **Who unblocks:** Arnav and the owner, by providing QuickBooks sandbox access.
- **The gate stays open** until that test runs. Until then the QuickBooks ledger approach is proven on fixtures only.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 13. Catalogue: [ADR-0059](ADR-0059-fixed-checks-priorities-thresholds.md).

## Follow-ups

- Run the sandbox test as soon as access exists. If it fails, go back to the owner (OQ5).
