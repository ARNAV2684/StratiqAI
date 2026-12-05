# Runway danger line

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Runway danger line |
| **Technical name** | 3 × the 6-month average Net Cash Burn |
| **ID** | `runway_danger_cash` |
| **Rule** | [rules.md](../rules.md), section 10 |
| **Rules version** | 2026.12.05-2 |

## What it may read

It reads no rows itself. It is calculated from: [Current runway](current_runway.md).

## Edge cases

- Three months of current runway's average Net Cash Burn, in cents, as of the run (S9.6.6's danger line).
- Unavailable when the average is zero or below (not burning cash) or there is no complete month.

## The test it must pass

answer key: runway_danger_cash
