# Revenue and spending summary

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Revenue and spending summary |
| **Technical name** | Profit and loss view (accrual) |
| **ID** | `pnl` |
| **Rule** | [rules.md](../rules.md), section 3 |
| **Rules version** | 2026.12.06-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `account_type`, `fully_qualified_name` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `amount_cents`, `counterparty_id`, `is_opening_balance`, `currency`, `deleted_at` |
| `counterparties` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Income, cost of goods sold, expenses, other income and other expenses come from the account type, never from a description.
- Lines post to one account each, so parents and children are never added twice.
- Setup entries and non-USD lines are left out.
- Must equal QuickBooks' own profit and loss report (see data_checks).

## The test it must pass

answer key: income, cogs, expenses, other_income, other_expenses, net_income
