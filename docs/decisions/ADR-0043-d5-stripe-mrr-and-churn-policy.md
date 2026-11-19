# ADR-0043 · D5: Stripe MRR and churn policy

- **Plan ID:** S5.1.2 (Map D5)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4), with one change: uncollectible invoices count. Owner sign-off on the answer key is still open (S5.4.5).
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.2)

## Context

Map D5 asks to "approve statuses, cancellation timing, discounts, recurring usage/tiered support, currency and interval behavior" and to fix the Northstar $500 refund. The questionnaire already settles discounts (OQ2), currency (OQ17) and the refund (OQ18). Statuses, cancellation timing, intervals, trials, proration and usage prices were still open.

## Decision

**Which subscriptions count**

- A subscription counts on a date when it has started and has not ended before that date. One that ended that day still counts, so its loss shows in the following month. This matches the Northstar Cobalt example (ends 31 March, churn appears in April).
- The subscription's status word is not used. Only its start and end dates, plus the invoice lines.

**Which invoice lines count**

- Invoices with status paid, open or **uncollectible** count, while the subscription is active. Draft and void do not. _(Changed by Arnav on 19 Nov 2026: the overnight draft left uncollectible out, so a payment Stripe gave up on would have lowered MRR. Your rule is that failed payments don't change MRR; the subscription's end date does. Unpaid money shows up in cash and in collections instead.)_
- Proration lines are left out.
- Monthly and yearly intervals are supported, with interval counts (for example every 3 months).
- Weekly, daily, usage and tiered lines are left out and reported as a coverage gap. They are never approximated (Map R1).
- Trials produce no invoice lines, so they count as zero.
- USD only (OQ17). Discounts are net (OQ2).

**Churn**

- Churn = customers with MRR at the previous snapshot and none now.
- Contraction is not churn.

**The refund**

- The $500 Northstar refund is a cash event. It never touches MRR (OQ2, OQ18).

## Why

- Dates and invoice lines are facts that do not change after the event. A status word is today's label and cannot rebuild last year's MRR.
- An open invoice is still a bill for the plan; a failed or late payment "is a cash event, not a change to the plan" (OQ2).
- Guessing usage or tiered amounts would put an untraceable number on screen.

## Consequences

- MRR for a past month can be rebuilt at any time from stored rows.
- A company billing mostly by usage, or weekly, will see a coverage gap and a low MRR. That is stated, not hidden.
- The comparison with Stripe's own MRR figure (rules section 12) does read the status word, only to explain the gap. It never feeds our MRR.
- Month assignment is in [ADR-0055](ADR-0055-u4-which-month-an-invoice-line-belongs-to.md). Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 5 and 6.

## Follow-ups

- Owner to confirm that uncollectible invoices stop counting.
