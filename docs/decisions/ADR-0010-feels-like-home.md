# ADR-0010 · "Feels like home" design rule

- **Plan ID:** L9
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

The customers are companies with no full-time finance leader. Their founders already know Stripe and QuickBooks. A brand-new layout would make them learn something before they get any value.

## Decision

The app borrows the structure and words founders know from Stripe and QuickBooks: a left sidebar, a top search, metric cards with a date range and a previous-period comparison, the same metric names, and drill-down from any number to its rows. We borrow patterns and words, never their branding.

## Why

- A familiar layout means a founder finds cash, runway and MRR in seconds.
- Using the same metric names avoids "is this the same number?" doubt.

## Consequences

- The app stays far simpler than QuickBooks.
- It leads with the forward-looking runway and gives founders a reason to visit every day.
- S2 produces a familiarity study and a design system built on this rule.
- The first-look test (find cash, runway and MRR unaided in under 10 seconds each) is how we check it.
- No branding is copied from Stripe or QuickBooks.
