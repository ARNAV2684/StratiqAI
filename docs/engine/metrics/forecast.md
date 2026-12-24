# Cash forecast

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash forecast |
| **Technical name** | 24-month monthly projection (Base, Best, Worst) |
| **ID** | `forecast` |
| **Rule** | [rules.md](../rules.md), section 11 |
| **Rules version** | 2026.12.24-1 |

## What it may read

It reads no rows itself. It is calculated from: [Cash today](available_cash.md), [Revenue and spending summary](pnl.md), [Gross Burn](gross_burn.md), [Cash Burn](cash_burn.md), [Cash Revenue](cash_revenue.md).

## Edge cases

- [object Object]
- Starts from the last complete month's Cash Revenue and Cash Burn, and from cash on the as-of date (ADR-0101 D2).
- Growth is capped at 20% a month for months 1–12 and 10% for months 13–24, both directions.
- Each capped month records the raw rate and the cap.
- Only the days left of the month under way are projected.
- Base's growth is the mean of the last 12 month-over-month changes, or every change with fewer than 13 complete months (ADR-0111); a skipped change still counts as one of the 12. Each scenario records the window behind each rate.
- A raw rate beyond 20% either way is flagged per scenario and series (growth_revenue_over_cap, growth_cost_over_cap), never for the what-if.
- Worst and Best take the lowest or highest single month's change in the last 6 complete months and record that month; with fewer than 2 usable changes, or on the wrong side of Base, they take Base's rate and say why (Spec section 8, 4 Dec 2026).
- An unavailable rate counts as 0% and is flagged.
- Financing payments inside the starting Cash Burn are reported per month (financing in the baseline).
- Custom never changes Base, Best, Worst or any card.
- Custom's hire lines (L19, S8.8.7) add people × cost each from the start month on, never grown or capped; a start before the forecast counts from month 1, one after month 24 changes nothing.

## The test it must pass

answer key: forecast_* for base, best and worst
