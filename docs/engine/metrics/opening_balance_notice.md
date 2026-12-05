# Opening balance entries

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Opening balance entries |
| **Technical name** | Setup entries |
| **ID** | `opening_balance_notice` |
| **Rule** | [rules.md](../rules.md), section 1 |
| **Rules version** | 2026.12.05-2 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_ledger_lines` | `id`, `txn_id`, `txn_date`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- A setup entry is in cash and counts as nothing else.

## The test it must pass

answer key: opening_balance_entries
