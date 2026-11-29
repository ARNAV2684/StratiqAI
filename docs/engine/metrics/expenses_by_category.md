# Spending by category

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Spending by category |
| **Technical name** | Expenses by account |
| **ID** | `expenses_by_category` |
| **Rule** | [rules.md](../rules.md), section 3 |
| **Rules version** | 2026.11.20-1 |

## What it may read

Worked out in the same pass as [Revenue and spending summary](pnl.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `account_type`, `fully_qualified_name` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `amount_cents`, `counterparty_id`, `is_opening_balance`, `currency`, `deleted_at` |
| `counterparties` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Categories are the founder's own QuickBooks accounts. Nothing is re-mapped (ADR-0044).
- Uncategorised spending is its own category and is always in the totals.

## The test it must pass

answer key: expense_by_category:<account ID>, with the full name as the label
