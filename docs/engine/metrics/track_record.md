# Cash calls within 10%

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash calls within 10% |
| **Technical name** | Forecast track record (replayed back-test) |
| **ID** | `track_record` |
| **Rule** | [rules.md](../rules.md), section 18 |
| **Rules version** | 2026.12.06-1 |

## What it may read

It reads no rows itself. It is calculated from: [Cash forecast](forecast.md), [Cash at each month-end](cash_month_end.md), [Revenue and spending summary](pnl.md), [Cash Burn](cash_burn.md), [Cash Revenue](cash_revenue.md).

## Edge cases

- A call is Base worked out again as of the end of a past month, judged on its third month's ending cash (Arnav, 30 Nov 2026).
- Within 10% of the real balance is a hit, worked exactly; exactly 10% counts; a zero balance needs an exact call.
- A month whose third month has not finished makes no call, and neither does one with under 6 complete months up to it (ADR-0101); the 24 loaded months give 16 calls from the first run.

## The test it must pass

answer key: track_record_*; made-up cash in src/facts.test.ts; method in docs/engine/track-record.md
