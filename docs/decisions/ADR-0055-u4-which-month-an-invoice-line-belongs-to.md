# ADR-0055 · U4: which month an invoice line belongs to

- **Plan ID:** DEC-20 (U4)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

OQ2 says MRR comes from the amounts invoiced "for each subscription period". The map says "at period end". A line whose service period runs from the 15th to the 14th could count at the month-end it covers, or in the month it was invoiced. Northstar's churn rule (ends 31 March, appears in April) points to month-end snapshots.

## Decision

- MRR is a snapshot on a date: the last day of each complete month, and the as-of date for the current month ("to date").
- A line counts on a date when its service period covers that date (start on or before the date, end after it). So a line counts in every month whose month-end falls inside its service period, not in the month it was invoiced.
- When lines from more than one invoice cover the date, the latest invoice wins.
- An annual line counts ÷ 12 in each of the twelve month-ends it covers (OQ2: "$14,400 counts as $1,200 a month for the 12 months it covers").
- A subscription cancelled after its invoice was paid stops counting from its end date, even though the paid period runs on.

## Why

- It matches OQ2's "for the 12 months it covers" and the Northstar series.
- A snapshot answers a plain question: "what recurring revenue was in force on this date".
- Stopping at the end date keeps cancelled customers out of MRR. The practice sandbox has this trap: the right answer is $17,200, not $20,800.

## Consequences

- A line that starts and ends inside one month, covering no month-end, never shows in a month-end MRR.
- A plan change mid-period shows at the next snapshot, from the latest invoice.
- The subscription rule (start and end dates) is in [ADR-0043](ADR-0043-d5-stripe-mrr-and-churn-policy.md).
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 5.
