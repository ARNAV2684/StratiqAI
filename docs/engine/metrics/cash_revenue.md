# Cash Revenue

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash Revenue |
| **Technical name** | Operating cash receipts |
| **ID** | `cash_revenue` |
| **Rule** | [rules.md](../rules.md), section 4 |
| **Rules version** | 2026.12.06-1 |

## What it may read

Worked out in the same pass as [Cash Burn](cash_burn.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `cash_flow_class`, `classification` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `amount_cents`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Money into the bank, without transfers and without financing (investment, loan proceeds).
- Bank interest and vendor refunds paid into the bank count (ADR-0052).
- A Stripe payout is counted once, as the bank deposit.
- Selling equipment or another fixed asset counts, as investing money (ADR-0102).

## The test it must pass

answer key: cash_revenue, operating_cash_inflows, financing_inflows, investing_inflows
