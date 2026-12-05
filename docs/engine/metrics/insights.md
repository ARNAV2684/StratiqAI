# What moved this month

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | What moved this month |
| **Technical name** | Insight facts (top movers) |
| **ID** | `insights` |
| **Rule** | [rules.md](../rules.md), section 15 |
| **Rules version** | 2026.12.06-1 |

## What it may read

It reads no rows itself. It is calculated from: [Gross Burn](gross_burn.md), [Spending by vendor](expenses_by_vendor.md), [Monthly recurring revenue](mrr.md), [What changed](drivers.md).

## Edge cases

- Spending compares the last two complete months; revenue compares the month under way with the last complete month, marked in flight.
- The top 4 movers by the size of their change, ties by ID; "no vendor" is never a mover.
- A share is unavailable when the month before is zero.

## The test it must pass

answer key: insight_*; planted movers in src/facts.test.ts
