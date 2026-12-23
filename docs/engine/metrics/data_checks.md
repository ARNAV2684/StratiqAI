# Data checks

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Data checks |
| **Technical name** | Roll-forward and tie-out checks |
| **ID** | `data_checks` |
| **Rule** | [rules.md](../rules.md), section 13 |
| **Rules version** | 2026.12.23-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `account_type` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `line_order`, `amount_cents`, `balance_cents`, `currency`, `deleted_at` |
| `qb_report_totals` | `id`, `report`, `month`, `row_key`, `amount_cents`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

It is also calculated from: [Revenue and spending summary](pnl.md), [Cash at each month-end](cash_month_end.md).

## Edge cases

- QuickBooks' own report totals are used only here, to double-check. They never drive a number.
- Any gap is a High item. There is no tolerance.
- Income and expense accounts start again from zero on the first day of each financial year. That is no gap.

## The test it must pass

answer key: rollforward_breaks, pnl_tieout_mismatches, cash_tieout_mismatches; Northstar broken amounts
