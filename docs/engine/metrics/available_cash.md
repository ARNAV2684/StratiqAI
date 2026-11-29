# Cash today

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash today |
| **Technical name** | Available Cash (book balance) |
| **ID** | `available_cash` |
| **Rule** | [rules.md](../rules.md), section 2 |
| **Rules version** | 2026.11.29-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `is_bank`, `currency`, `deleted_at` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `line_order`, `balance_cents`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Bank accounts only. Credit cards and loans are never cash.
- The balance is the ledger's own running balance on the as-of date, shown with that date.
- A real negative balance is kept. An account with no line yet is unknown, never zero.
- A quiet month carries the last balance forward.

## The test it must pass

answer key: available_cash (as-of), cash_month_end (every month)
