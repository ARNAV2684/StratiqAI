# Good news

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Good news |
| **Technical name** | Positive movers |
| **ID** | `good_news` |
| **Rule** | [rules.md](../rules.md), section 16 |
| **Rules version** | 2026.12.05-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `stripe_invoices` | `id`, `status`, `invoice_date`, `currency`, `deleted_at`, `livemode` |
| `stripe_invoice_lines` | `id`, `invoice_id`, `customer_id`, `is_recurring`, `interval`, `interval_count`, `amount_net_cents`, `currency`, `deleted_at`, `livemode` |
| `stripe_customers` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

It is also calculated from: [Monthly recurring revenue](mrr.md), [Spending by vendor](expenses_by_vendor.md), [What moved this month](insights.md).

## Edge cases

- Every positive move is saved, ranked by size within its kind (Arnav, 30 Nov 2026); S13 decides which become items.
- A cost falling is shown as a positive amount; "no vendor" is left out.
- Annual cash brought forward counts only paid invoices dated in the last complete month, less one month of each line.

## The test it must pass

answer key: good_news_*; planted plans, costs and annual plans in src/facts.test.ts
