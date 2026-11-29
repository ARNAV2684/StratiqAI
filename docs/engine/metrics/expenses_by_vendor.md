# Spending by vendor

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Spending by vendor |
| **Technical name** | Expenses by counterparty |
| **ID** | `expenses_by_vendor` |
| **Rule** | [rules.md](../rules.md), section 3 |
| **Rules version** | 2026.11.29-1 |

## What it may read

Worked out in the same pass as [Revenue and spending summary](pnl.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `account_type`, `fully_qualified_name` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `amount_cents`, `counterparty_id`, `is_opening_balance`, `currency`, `deleted_at` |
| `counterparties` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Lines with no vendor are grouped as "no vendor".

## The test it must pass

answer key: expense_by_vendor:<vendor ID or none>, with the name as the label
