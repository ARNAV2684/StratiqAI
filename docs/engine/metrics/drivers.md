# What changed

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | What changed |
| **Technical name** | Revenue and cost drivers |
| **ID** | `drivers` |
| **Rule** | [rules.md](../rules.md), section 7 |
| **Rules version** | 2026.12.06-1 |

## What it may read

It reads no rows itself. It is calculated from: [Monthly recurring revenue](mrr.md), [Spending by category](expenses_by_category.md), [Spending by vendor](expenses_by_vendor.md).

## Edge cases

- The change against the month before, per customer, plan, category and vendor, largest first.
- Decreases are listed too.

## The test it must pass

engine tests: the October 2025 event and the planted upgrades
