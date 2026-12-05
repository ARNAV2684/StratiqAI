# MRR growth

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | MRR growth |
| **Technical name** | Month-over-month MRR growth rate |
| **ID** | `mrr_growth` |
| **Rule** | [rules.md](../rules.md), section 5 |
| **Rules version** | 2026.12.05-1 |

## What it may read

It reads no rows itself. It is calculated from: [Monthly recurring revenue](mrr.md).

## Edge cases

- Each complete month's MRR against the complete month before, as a share in bp, rounded half away from zero.
- Complete months only (Arnav, 2 Dec 2026). The month under way has none, and neither has the first month.
- Unavailable when the month before had no MRR.

## The test it must pass

answer key: mrr_growth
