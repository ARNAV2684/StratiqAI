# Records not in US dollars

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Records not in US dollars |
| **Technical name** | Non-USD records |
| **ID** | `non_usd_notice` |
| **Rule** | [rules.md](../rules.md), section 1 |
| **Rules version** | 2026.12.05-2 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_ledger_lines` | `id`, `currency`, `deleted_at` |
| `stripe_invoices` | `id`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Stored, flagged and left out of every sum. Nothing is converted (owner's Q17).

## The test it must pass

answer key: non_usd_ledger_lines, non_usd_stripe_invoices
