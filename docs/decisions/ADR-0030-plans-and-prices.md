# ADR-0030 · Plans and prices; card at onboarding

- **Plan ID:** DEC-16
- **Status:** Provisional: decided autonomously 19–20 Nov; Arnav to confirm; awaiting owner sign-off. Until then the website hides the prices and shows only the plans (Arnav, ST6, 19 Nov 2026).
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S4 (block S4.3.1; needs the owner)
- **Amended by:** [ADR-0116](ADR-0116-plan-and-card-after-first-look.md) (Proposed), 24 Dec 2026: the card can be skipped only until charging starts, and the step comes after the first look.

## Context

Billing needs plans and prices to build against, and onboarding needs to know whether a card is required. The owner has not signed these off.

## Decision

Provisional, taken from the site as it is today:

- Design Partner: $260 per month
- Early Bird: $280 per month
- Standard: $400 per month
- A card is optional at onboarding.

## Why

- These are the prices already public on the site, so they are the safest default.
- An optional card matches the customer flow ([ADR-0004](ADR-0004-customer-flow.md)).

## Consequences

- Billing (S4.3) and the website's pricing page (W2.1.5) are built on these numbers.
- Plans and prices are kept as data, so a change does not need a code change.
- Nothing is charged for real until the owner signs off.

## Follow-ups

- Owner sign-off, including design-partner discounts ([owner-questions.md](owner-questions.md), question 1).
