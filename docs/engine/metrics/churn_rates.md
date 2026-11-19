# Churn

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Churn |
| **Technical name** | MRR churn rate and customer churn rate |
| **ID** | `churn_rates` |
| **Rule** | [rules.md](../rules.md), section 6 |
| **Rules version** | 2026.11.20-1 |

## What it may read

It reads no rows itself. It is calculated from: [Monthly recurring revenue](mrr.md).

## Edge cases

- Unavailable when there was no MRR, or no customer, the month before. Never a division by zero.

## The test it must pass

answer key: mrr_churn_rate, customer_churn_rate
