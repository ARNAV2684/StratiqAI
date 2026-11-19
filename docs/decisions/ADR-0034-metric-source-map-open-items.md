# ADR-0034 · Open Metric Source Map items

- **Plan ID:** DEC-20
- **Status:** Closed: every item was decided by Arnav on 19 Nov 2026 (stabilization ST4), in ADR-0041 to ADR-0059.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.2; with the owner where needed)

## Context

The engine rules follow the questionnaire answers ([ADR-0014](ADR-0014-engine-rules-follow-questionnaire.md)). Some Metric Source Map items are still open.

## Decision

No item is decided here. Each one is decided in S5:

- D4
- D5
- D8
- D9
- The short-history growth formula
- The map-only metrics: estimated cash today, cash-out date, 30-day burn window, driver drill-down, Stripe collections and fees, tie-out checks

## Why

- S5 is where the canonical schema and the metric map are agreed, with the practice company to test against.
- Some items need the owner.

## Consequences

- The per-item ADRs are added in S5, numbered ADR-0035 onwards.
- S5 is done only when every open map item has a decision.
- The engine (S8) is built on those decisions.

## Follow-ups

- Raise the items with the owner ([owner-questions.md](owner-questions.md), question 10).
