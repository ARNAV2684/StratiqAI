# ADR-0028 · Error monitoring: Sentry

- **Plan ID:** DEC-14
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S1

## Context

We need to find bugs once the product runs outside the laptop. There is no Sentry account tonight.

## Decision

Error monitoring uses Sentry. The adapter is a no-op while the key is empty, the same pattern as analytics ([ADR-0027](ADR-0027-product-analytics.md)).

## Why

- It is the plan's recommendation for finding bugs.
- A no-op adapter means the code is ready and nothing is sent until we choose to switch it on.

## Consequences

- Error monitoring is wired but off locally by default (S1.5.4); a test error appears when it is switched on.

## Follow-ups

- Create the Sentry account later; add it to the subprocessors list (S14).
