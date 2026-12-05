# Net Cash Burn

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Net Cash Burn |
| **Technical name** | Net cash burn (what runway uses) |
| **ID** | `net_cash_burn` |
| **Rule** | [rules.md](../rules.md), section 4 |
| **Rules version** | 2026.12.06-1 |

## What it may read

Worked out in the same pass as [Cash Burn](cash_burn.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `cash_flow_class`, `classification` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `amount_cents`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Cash Burn less Cash Revenue. Financing payments are in; financing receipts are out.

## The test it must pass

answer key: net_cash_burn
