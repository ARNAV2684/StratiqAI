# Monthly recurring revenue

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Monthly recurring revenue |
| **Technical name** | MRR |
| **ID** | `mrr` |
| **Rule** | [rules.md](../rules.md), section 5 |
| **Rules version** | 2026.12.05-2 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `stripe_subscriptions` | `id`, `start_date`, `ended_date`, `currency`, `deleted_at`, `livemode` |
| `stripe_invoices` | `id`, `status`, `invoice_date`, `currency`, `deleted_at`, `livemode` |
| `stripe_invoice_lines` | `id`, `invoice_id`, `customer_id`, `subscription_id`, `product_id`, `is_recurring`, `proration`, `amount_net_cents`, `period_start_date`, `period_end_date`, `interval`, `interval_count`, `currency`, `deleted_at`, `livemode` |
| `stripe_customers` | `id`, `name` |
| `stripe_products` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- From invoice lines linked to a subscription, after discounts, without tax (owner's Q2).
- Recurring lines only. Setup fees and other one-off lines never count.
- An annual plan counts as one twelfth in each of the twelve months it covers.
- Refunds and failed payments do not change it.
- A subscription cancelled after its invoice was paid stops counting from the day it ended.
- Weekly, daily, usage and tiered prices are left out and reported as a coverage gap.
- A live company ignores test-mode records.

## The test it must pass

answer key: mrr, mrr_by_customer, mrr_by_plan; Northstar series Aug 2025 – Jul 2026
