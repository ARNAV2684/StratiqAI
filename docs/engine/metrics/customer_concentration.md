# Customer concentration

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Customer concentration |
| **Technical name** | Top customer, top-three and top-five share of MRR |
| **ID** | `customer_concentration` |
| **Rule** | [rules.md](../rules.md), section 6 |
| **Rules version** | 2026.12.05-1 |

## What it may read

It reads no rows itself. It is calculated from: [Monthly recurring revenue](mrr.md).

## Edge cases

- Subscriptions are grouped by customer. With fewer than five customers, all are included.
- Unavailable when MRR is zero.

## The test it must pass

answer key: top_customer_concentration, top3_concentration, top5_concentration
