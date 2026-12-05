# Operating Net Burn

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Operating Net Burn |
| **Technical name** | Net operating cash burn |
| **ID** | `operating_net_burn` |
| **Rule** | [rules.md](../rules.md), section 4 |
| **Rules version** | 2026.12.05-2 |

## What it may read

Worked out in the same pass as [Cash Burn](cash_burn.md), so it may read the same fields.

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `cash_flow_class`, `classification` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `amount_cents`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Operating money out less operating money in. All financing is left out, interest included.
- Buying or selling equipment and other fixed assets is investing money and is left out (ADR-0102).
- A calendar month (ADR-0051). A negative figure is kept, never shown as zero.

## The test it must pass

answer key: operating_net_burn
