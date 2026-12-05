# Refunds that may be taken twice

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Refunds that may be taken twice |
| **Technical name** | Stripe refund repeated by a bank payment |
| **ID** | `possible_double_refunds` |
| **Rule** | [rules.md](../rules.md), section 14 |
| **Rules version** | 2026.12.05-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `stripe_refunds` | `id`, `amount_cents`, `status`, `refund_date`, `currency`, `deleted_at`, `livemode` |
| `qb_accounts` | `id`, `cash_flow_class` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `amount_cents`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- A succeeded Stripe refund, and a bank payment out of exactly its amount at most 10 days away.
- Flagged and still counted. The notice changes no number.
- Money into the bank, a different amount or more than 10 days apart is never flagged.
- Each bank payment repeats at most one refund.

## The test it must pass

answer key: possible_double_refund_pairs; Northstar Delta Commerce $500
