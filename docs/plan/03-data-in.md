> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/03-data-in.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 3 · Data in (S5, S6, S7)

Back to the [master plan](README.md) · [all sprints](sprints/README.md)

> **Since 20 Nov 2026 every sprint has its own page** in [`sprints/`](sprints/README.md), with what it does in simple words, where it stands and its dependencies. This page is now an index. The original is kept in [`archive/phase-files-2026-11-20/03-data-in.md`](archive/phase-files-2026-11-20/03-data-in.md).

The rule for this whole phase: **store an exact raw copy first, then build a cleaned copy from it.** Never clean before storing. QuickBooks data is tidy in format but raw in meaning: uncategorised spending, the same payout recorded twice, transfers between the company's own accounts, edits and deletions made months later. Stripe data is cleaner, but it has test-mode records, refunds, fees and annual plans that need care.

## Sprints in this phase

- [S5 · One shape for data](sprints/S05-one-shape-for-data.md): One shape for all the data: decide what every number means, design the tables that hold a raw copy and a cleaned copy of the books, turn the Metric Source Map into code, and prepare a practice company with a signed answer key to test against.
- [S6 · Live Stripe](sprints/S06-live-stripe.md): Live Stripe: the founder clicks once to connect their Stripe; 24 months of history load; new changes arrive every night and on "Refresh now". Raw first, then cleaned.
- [S7 · Live QuickBooks](sprints/S07-live-quickbooks.md): Live QuickBooks: one click connects QuickBooks; 24 months load; edits and deletions made later flow through; totals are checked against QuickBooks' own reports.
