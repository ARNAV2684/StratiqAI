# ADR-0014 · Engine rules follow the questionnaire answers

- **Plan ID:** L13
- **Status:** Accepted
- **Date:** 14 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

Two documents describe how the numbers are calculated: the Metric Source Map and the owner's questionnaire answers (12 Nov). They differ in places.

## Decision

Where they differ, the engine follows the questionnaire answers:

- MRR comes from subscription invoice lines, net of discounts.
- Projected runway is the headline, with current runway beside it.
- The projection starts from the last 3 complete months.
- Four burn names, as in Q7.
- A 24-month monthly forecast.
- Growth caps of 20%, then 10%.
- Base, Best and Worst scenarios, plus a chart-only Custom.
- Every engine run is saved.
- The first load is 24 months; sync runs once a night, plus "Refresh now".
- USD only.

## Why

- One written rule per metric lets us test the engine against a signed answer key.
- Two sources that disagree cannot both drive the engine; one has to win.

## Consequences

- The Metric Source Map in the repo is updated to match the questionnaire answers (S5).
- These rules drive the engine in S8 and its golden tests.
- Multi-currency maths and the day-by-day runway method are not in V1.
- Map items still open are tracked in [ADR-0034](ADR-0034-metric-source-map-open-items.md).
