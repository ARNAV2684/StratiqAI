# Cash at each month-end

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash at each month-end |
| **Technical name** | Historical cash balance |
| **ID** | `cash_month_end` |
| **Rule** | [rules.md](../rules.md), section 2 |
| **Rules version** | 2026.11.20-1 |

## What it may read

Worked out in the same pass as [Cash today](available_cash.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `is_bank`, `currency`, `deleted_at` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `line_order`, `balance_cents`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- The sum of the bank accounts' balances on the last day of each complete month.

## The test it must pass

answer key: cash_month_end
