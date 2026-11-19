# ADR-0073 · QuickBooks ledger: one report per month, accrual basis, replaced by month

- **Plan ID:** S7.2.3, S7.3.3 (owner's Q5; Metric Source Map Q3)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST5). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S7; confirm in the live sandbox test (S7.5.3)

## Context

The owner chose the ledger report as the source of the numbers, with the change feed deciding which periods to pull again (Q5). The report has a cell limit, its rows carry no stable unique ID, and Intuit stamps each report with the time it was generated. No Intuit sandbox exists yet, so these choices are made from Intuit's documentation.

## Decision

1. The GeneralLedger report is pulled **one calendar month at a time**, for the current month and the 24 before it (or from the company's start date if later), with the columns date, transaction type, number, name, memo, split, amount and balance.
2. Reports are pulled on the **accrual basis** by default. Revenue is accrual-basis in the engine rules, and cash comes from bank account balances, which are the same on either basis. The basis is stored on every row, and the loader takes a `basis` option.
3. A report's raw record is keyed by basis and month (`Accrual:2026-09`). Two copies are compared without `Header.Time`, so an unchanged month pulled again writes nothing.
4. When a month is pulled again and differs, **that month's cleaned ledger lines are replaced as a whole**: the old lines are marked superseded (never erased) and the new ones inserted. Lines are never merged row by row.
5. A change to a transaction re-pulls the month it is in now and the month it was in before. A change to an account, or a deletion of a record we never stored, re-pulls every month.
6. A full re-check of every month runs once per calendar month.

## Why

- One month per request stays under the cell limit and gives a natural unit for re-pulling and for tie-out.
- The Metric Source Map says of report rows: "prefer validated identifiers or replace a reconciled report window rather than append rows blindly."
- Comparing without the generated time stops every nightly run from looking like a change.

## Consequences

- A cleaned ledger line's identity is (company, basis, month, account, position in the account), plus the transaction ID when QuickBooks gives one.
- If the live test shows cash-basis numbers are needed too, the loader runs a second time with `basis: 'Cash'`; nothing else changes.

## Follow-ups

- Confirm the column keys, the cell limit and the throttling headers in the first live sandbox run.
