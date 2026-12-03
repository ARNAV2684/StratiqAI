# Test-mode records ignored

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Test-mode records ignored |
| **Technical name** | Stripe test-mode records |
| **ID** | `test_mode_notice` |
| **Rule** | [rules.md](../rules.md), section 1 |
| **Rules version** | 2026.11.29-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `stripe_subscriptions` | `livemode` |
| `stripe_invoices` | `livemode` |
| `stripe_invoice_lines` | `livemode` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- A live company ignores them. A test company (the practice company) counts them.

## The test it must pass

answer key: test_mode_records (0 for the practice company, a test company); engine tests: the practice company run as a live company
