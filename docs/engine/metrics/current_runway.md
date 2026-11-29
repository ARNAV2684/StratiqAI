# Current runway

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Current runway |
| **Technical name** | Cash ÷ 6-month average Net Cash Burn |
| **ID** | `current_runway` |
| **Rule** | [rules.md](../rules.md), section 10 |
| **Rules version** | 2026.11.29-1 |

## What it may read

It reads no rows itself. It is calculated from: [Cash today](available_cash.md), [Net Cash Burn](net_cash_burn.md).

## Edge cases

- Complete months only. The current month never enters the average.
- Under 6 complete months it is still shown, with a lower-confidence warning (L14).
- [object Object]
- Rounded down, so it is never overstated.

## The test it must pass

answer key: current_runway_months, current_runway_average_net_cash_burn
