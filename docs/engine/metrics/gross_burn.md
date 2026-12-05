# Gross Burn

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Gross Burn |
| **Technical name** | Accrual gross burn (COGS + operating expenses) |
| **ID** | `gross_burn` |
| **Rule** | [rules.md](../rules.md), section 4 |
| **Rules version** | 2026.12.06-1 |

## What it may read

Worked out in the same pass as [Revenue and spending summary](pnl.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `account_type`, `fully_qualified_name` |
| `qb_ledger_lines` | `id`, `account_id`, `txn_date`, `amount_cents`, `counterparty_id`, `is_opening_balance`, `currency`, `deleted_at` |
| `counterparties` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Other Expenses are left out, always (owner's Q7).
- A bill counts in the month it is dated, paid or not.
- Spending booked to an asset (equipment, a deposit) is not in Gross Burn.

## The test it must pass

answer key: gross_burn
