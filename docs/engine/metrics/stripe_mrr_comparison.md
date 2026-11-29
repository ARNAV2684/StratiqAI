# Our MRR against Stripe's

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Our MRR against Stripe's |
| **Technical name** | MRR reconciliation with Stripe's dashboard figure |
| **ID** | `stripe_mrr_comparison` |
| **Rule** | [rules.md](../rules.md), section 12 |
| **Rules version** | 2026.11.29-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `stripe_subscriptions` | `id`, `customer_id`, `status`, `price_id`, `quantity`, `currency`, `deleted_at`, `livemode` |
| `stripe_prices` | `id`, `unit_amount_cents`, `interval`, `interval_count`, `currency`, `deleted_at`, `livemode` |
| `stripe_invoice_lines` | `id`, `amount_cents`, `interval`, `interval_count` |
| `stripe_customers` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

It is also calculated from: [Monthly recurring revenue](mrr.md).

## Edge cases

- Every gap carries a reason; a discount, a price that differs from the last invoice, no invoice yet, or a subscription Stripe no longer counts.
- The reasons add up to the whole gap, to the cent.
- Stripe's figure ignores discounts and takes the subscription's current price; ours follows the invoices.

## The test it must pass

answer key: stripe_style_mrr, stripe_mrr_gap, stripe_mrr_gap_*; Northstar Atlas Robotics
