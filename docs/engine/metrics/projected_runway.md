# Projected runway

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Projected runway |
| **Technical name** | First forecast month with cash at or below zero |
| **ID** | `projected_runway` |
| **Rule** | [rules.md](../rules.md), section 11 |
| **Rules version** | 2026.12.05-1 |

## What it may read

It reads no rows itself. It is calculated from: [Cash forecast](forecast.md).

## Edge cases

- Zero exactly counts as out of cash (ADR-0053).
- If cash never reaches zero in 24 months, "more than 24 months" plus the lowest projected balance.
- The first month at or below zero stands even if cash recovers later.
- Cash already at or below zero on the as-of date is "out of cash now".
- [object Object]
- [object Object]

## The test it must pass

answer key: projected_runway_*, lowest_projected_balance
