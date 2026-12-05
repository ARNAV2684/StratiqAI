# Cash by bank account

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash by bank account |
| **Technical name** | Bank balance by account |
| **ID** | `cash_by_account` |
| **Rule** | [rules.md](../rules.md), section 21 |
| **Rules version** | 2026.11.29-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- The same balances as Cash today and Cash at each month-end, one per bank account, filed by the account's ID with its name shown.
- They add up exactly to available_cash on the as-of date and to cash_month_end at each month-end.
- An account with no line yet gets no row (unknown, never zero). A real negative balance is kept.
- Reads only the account names here; which accounts count and their balances come from Cash today's pass.

## The test it must pass

answer key: available_cash_by_account:<account ID> (as-of), cash_month_end_by_account:<account ID> (every month)
