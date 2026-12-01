# Lower confidence, month by month

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Lower confidence, month by month |
| **Technical name** | Forecast confidence flag per month |
| **ID** | `forecast_lower_confidence` |
| **Rule** | [rules.md](../rules.md), section 11 |
| **Rules version** | 2026.11.29-1 |

## What it may read

It reads no rows itself. It is calculated from: [Cash forecast](forecast.md).

## Edge cases

- One flag per forecast month, the same for Base, Best, Worst and the what-if (1 = lower confidence).
- Months 13–24 are lower confidence; with under 6 complete months, every month is (L14).
- [object Object]

## The test it must pass

answer key: forecast_lower_confidence
