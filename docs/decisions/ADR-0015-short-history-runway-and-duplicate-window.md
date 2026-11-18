# ADR-0015 · Runway under 6 months of history; 10-day duplicate window

- **Plan ID:** L14
- **Status:** Accepted
- **Date:** 14 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

Two engine details needed a firm rule: what to show when a company has little history, and how close in time two look-alike transactions must be to count as a possible duplicate.

## Decision

- Runway is shown even with under 6 months of history, with a lower-confidence warning.
- The look-alike duplicate window is 10 days.

## Why

- Runway is the headline of the product, so hiding it from a young company would remove the main reason to open the app. A clear warning is more honest than a blank.
- A fixed window gives the duplicate check one rule that can be tested.

## Consequences

- Wherever runway appears with short history, the lower-confidence warning appears with it.
- The practice company and the golden tests need to cover both cases (S5, S8).
- The growth formula to use with short history is still open (see [ADR-0034](ADR-0034-metric-source-map-open-items.md)).
