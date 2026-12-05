# Stripe against QuickBooks revenue

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Stripe against QuickBooks revenue |
| **Technical name** | Stripe MRR vs QBO revenue variance |
| **ID** | `revenue_check` |
| **Rule** | [rules.md](../rules.md), section 12 |
| **Rules version** | 2026.12.06-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `stripe_invoices` | `id`, `invoice_date`, `currency`, `deleted_at`, `livemode` |
| `stripe_invoice_lines` | `id`, `invoice_id`, `is_recurring`, `interval`, `currency`, `deleted_at`, `livemode` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

It is also calculated from: [Monthly recurring revenue](mrr.md), [Revenue and spending summary](pnl.md).

## Edge cases

- Warns strictly above 10%. At exactly 10% there is no warning.
- Unavailable when MRR is zero. It never uses cash revenue.
- Names the annual plan when a yearly line was invoiced that month (owner's Q10).
- The gap and its reason are saved with every run; the founder's Medium item comes in S13.

## The test it must pass

answer key: revenue_check_gap, revenue_check_warn, revenue_check_reason
