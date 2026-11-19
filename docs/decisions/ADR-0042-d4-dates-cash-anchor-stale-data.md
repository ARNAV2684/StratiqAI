# ADR-0042 · D4: dates, the cash anchor and stale data

- **Plan ID:** S5.1.2 (Map D4)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.2)

## Context

Map D4 asks to "approve cash anchor, runway days convention and stale threshold" and to "validate real negatives, as-of dates and missing versus zero periods". The questionnaire gives no stale threshold (digest U12) and does not say what the 3-month average applies to (U7).

## Decision

**Dates**

- All dates are UTC calendar dates. A timestamp becomes the UTC date it falls on.
- The "as of" date is an input to every run. The engine never reads the clock.
- A month is complete when it lies wholly inside the period the data covers and ends on or before the as-of date. The month that contains the as-of date is the current month and is never complete (unless the as-of date is its last day).

**The cash anchor**

- Available Cash is the latest ledger balance of the bank accounts on the as-of date, added up, and shown with that date.
- Real negative balances are kept. A missing balance is never treated as zero: an account with no line yet is left out as unknown. A balance is carried forward through a quiet month.
- The forecast starts from Available Cash on the as-of date. The 3-month average gives the starting monthly Cash Revenue and Cash Burn only (U7).
- When the as-of date falls inside the first forecast month, only the days left in that month are projected: N(1) × days left ÷ days in the month. So the same burn is not counted twice and fresh funding is not ignored.

**Runway convention**

- Runway is stated in months, two decimals, rounded down. There is no conversion to days in V1.

**Stale data**

- Data is stale when the last successful sync is more than 48 hours before the check runs. That is two missed nightly runs. It is a High item.

## Why

- A fixed as-of date makes every run repeatable and testable.
- Starting from the latest real balance uses the best fact we have. Scaling the first month avoids taking a full month of burn from a balance that already reflects part of it.
- Unknown is safer than zero: a zero would silently shorten runway.
- One missed night can be a short outage. Two is a problem the founder should see.

## Consequences

- Every number on screen carries its as-of date.
- No "runway in days" and no cash-out date separate from the projected-runway month ([ADR-0047](ADR-0047-map-only-metrics-in-or-out.md)).
- The stale check is in the catalogue ([ADR-0059](ADR-0059-fixed-checks-priorities-thresholds.md)).
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 1, 2 and 11.

## Follow-ups

- Owner to confirm the 48-hour threshold and the months-only convention.
