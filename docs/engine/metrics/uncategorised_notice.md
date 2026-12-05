# Uncategorised transactions

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Uncategorised transactions |
| **Technical name** | Uncategorized transaction share |
| **ID** | `uncategorised_notice` |
| **Rule** | [rules.md](../rules.md), section 9 |
| **Rules version** | 2026.12.05-2 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `is_uncategorised` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- By count of transactions, strictly above 10%.
- They are always included in totals and never given a category.

## The test it must pass

answer key: uncategorised_share, uncategorised_flag
