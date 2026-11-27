# Our MRR inputs against Stripe's own MRR (S6.6.3)

Back to the [docs index](../README.md) · the rules: [ADR-0014](../decisions/ADR-0014-engine-rules-follow-questionnaire.md) (L13) and [ADR-0043](../decisions/ADR-0043-d5-stripe-mrr-and-churn-policy.md) (which subscriptions and lines count) · the sandbox: [S0.5.5 inventory](../decisions/spikes/S0.5.5-stripe-sandbox-inventory.md) · the cleaned rows: [canonical shapes](canonical-shapes.md)

Founders know the MRR on Stripe's Billing overview. If our number differs and we can't say why, they stop trusting every other number (the "familiarity trap", S6's demo step 5). This page compares the two on the practice sandbox and lists every reason they can differ.

## The result (27 Nov 2026, Sandbox Co)

|                                                                     | MRR                        |
| ------------------------------------------------------------------- | -------------------------- |
| Stripe's Billing overview (Arnav, 18 Nov 2026; S0.5.5)              | **$17,200** (ARR $206,400) |
| Our MRR inputs, by L13 and ADR-0043, from Sandbox Co's cleaned rows | **$17,200**                |
| The same lines without respecting cancellations                     | $20,800                    |

**They match.** The 12 subscription lines that cover 27 Nov: 9 monthly plans ($900 × 4, $1,800 × 3, $3,500 × 2 = $16,000), one annual plan ($14,400 ÷ 12 = $1,200), and two cancelled Growth subscriptions ($1,800 each). Those two were paid on 16 Nov and cancelled the same day. Their lines still cover today, so counting them gives $20,800; ADR-0043's rule (a subscription counts on a date when it has started and has not ended before that date) leaves them out and gives Stripe's $17,200.

This is the planted trap from S0.5.5. ADR-0043 already handles it; **the engine (S8) must keep to it**: a line whose subscription ended before the date is left out, even when the line's service period still covers the date. It belongs in the answer key's planted cases.

These are MRR **inputs**, read straight from the cleaned rows to check the data. The MRR a founder sees comes only from a saved engine run (rule 6), from S8.

## How to check it again

Read only, against the cloud project (Sandbox Co):

```sql
with co as (select id from public.companies where name = 'Sandbox Co'),
lines as (
  select l.*, s.ended_date,
         case l.interval when 'month' then l.amount_net_cents / l.interval_count
                         when 'year' then l.amount_net_cents / (12 * l.interval_count) end as monthly_cents
  from public.stripe_invoice_lines l
  join public.stripe_invoices i on i.company_id = l.company_id and i.id = l.invoice_id
  left join public.stripe_subscriptions s on s.company_id = l.company_id and s.id = l.subscription_id
  where l.company_id = (select id from co) and l.is_recurring and l.deleted_at is null
    and i.status in ('paid', 'open', 'uncollectible') and l.currency = 'usd'
    and date '2026-11-27' >= l.period_start_date and date '2026-11-27' < l.period_end_date
)
select sum(monthly_cents) as naive_cents,
       sum(monthly_cents) filter (where ended_date is null or ended_date >= date '2026-11-27') as mrr_cents
from lines;
```

Then compare with **Billing → Overview → MRR** in the sandbox's Stripe dashboard (Arnav opens it; we never sign in to Stripe for him).

## Every reason the two may differ

| Reason                                    | What Stripe's MRR does                                        | What ours does (L13, ADR-0041 to 0059)                                                                    | On the sandbox                                                          |
| ----------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Cancelled but paid**                    | Drops the subscription when it ends                           | Leaves out lines of subscriptions that ended before the date (ADR-0043); one ending that day still counts | The $3,600 trap: handled                                                |
| **Annual plans**                          | Divides by 12                                                 | Divides by 12 (`interval = year`)                                                                         | $14,400 → $1,200: same                                                  |
| **Discounts**                             | Net of discounts                                              | Net of discounts (`amount_net_cents`)                                                                     | None in the sandbox; the practice company has a 20% coupon for 3 months |
| **Timing**                                | Updates through the day, from subscriptions                   | From invoice lines, as of the last sync (nightly or Refresh now)                                          | Same day: no gap                                                        |
| **Upcoming changes**                      | Counts a plan change once it takes effect on the subscription | Counts it from the first invoice line on the new price                                                    | None in the sandbox                                                     |
| **Trials**                                | Leaves out trialing subscriptions                             | Trials make no invoice lines, so they count as zero (ADR-0043)                                            | None in the sandbox                                                     |
| **Prorations**                            | Not in MRR                                                    | Proration lines are left out (ADR-0043; the cleaned line carries `proration`)                             | None in the sandbox                                                     |
| **Uncollectible invoices**                | Keeps the subscription in MRR until it's cancelled            | Counted (ADR-0043, Arnav's change on 19 Nov)                                                              | None in the sandbox                                                     |
| **Refunds and failed payments**           | Don't change MRR                                              | Don't change MRR (L13)                                                                                    | None in the sandbox                                                     |
| **Test mode**                             | The test dashboard shows test MRR                             | Test-mode rows count only for a test company (`countsInSums`)                                             | Sandbox Co is a test company: counted                                   |
| **Other currencies**                      | Converts to the account's currency                            | Non-USD rows are kept but left out of sums (V1)                                                           | All USD                                                                 |
| **Weekly, daily, usage or tiered prices** | Counted                                                       | Left out and reported as a coverage gap, never estimated (ADR-0043)                                       | None                                                                    |
| **One-off invoice items**                 | Not in MRR                                                    | Not recurring: left out                                                                                   | None                                                                    |

When a real founder's numbers differ, this table is the first place to look. Each difference found on real data gets a row here.
