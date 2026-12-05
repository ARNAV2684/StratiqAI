# New, expansion, contraction and churned MRR

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | New, expansion, contraction and churned MRR |
| **Technical name** | MRR bridge |
| **ID** | `mrr_movements` |
| **Rule** | [rules.md](../rules.md), section 6 |
| **Rules version** | 2026.12.05-2 |

## What it may read

It reads no rows itself. It is calculated from: [Monthly recurring revenue](mrr.md).

## Edge cases

- Previous + new + expansion − contraction − churned = current, every month.
- Contraction is never churn. A customer with any MRR left has not churned.
- Churn shows in the month after the subscription's last day.

## The test it must pass

answer key: new_mrr, expansion_mrr, contraction_mrr, churned_mrr
