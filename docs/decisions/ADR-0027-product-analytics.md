# ADR-0027 · Product analytics: PostHog

- **Plan ID:** DEC-13
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S1

## Context

One measure of V1 is whether founders come back without an email nudge. That needs product analytics. The product holds financial data, so what goes into events matters.

## Decision

Product analytics uses PostHog with privacy-friendly settings. No financial values go into events. The adapter is a no-op while the key is empty.

## Why

- We need to measure whether founders come back by choice, from day one.
- Keeping financial values out of events means the analytics tool never holds a client's numbers.

## Consequences

- Analytics is wired but off locally by default (S1.5.4).
- The website's analytics plan (W1.3.4) follows the same rule.

## Follow-ups

- Create the PostHog account later; add it to the subprocessors list (S14).
