# Bank accounts to confirm

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Bank accounts to confirm |
| **Technical name** | Cash account confirmation |
| **ID** | `bank_account_notice` |
| **Rule** | [rules.md](../rules.md), section 2 |
| **Rules version** | 2026.11.20-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `bank_needs_confirmation`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- The one correction a founder may make to the data (owner's Q12).

## The test it must pass

engine tests: checks
