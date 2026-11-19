# ADR-0049 · The eighteen unclear points (U1–U18), each settled

- **Plan ID:** DEC-20
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

Section 20 of the [engine rules digest](../reference/engine-rules-digest.md) lists eighteen points where the sources can be read two ways. Each needed a choice before the metric it touches is built.

## Decision

| #   | Choice                                                                                                                                                                                                         | Detail                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| U1  | Card payments into a credit-card account are left out of Cash Burn. Purchases on the card count when made. A settlement booked straight to an expense (no card account) is an ordinary bank payment and counts | [ADR-0050](ADR-0050-u1-credit-card-purchases-payments-settlements.md)                                               |
| U2  | Operating Net Burn is a calendar-month figure. The card shows the latest complete month                                                                                                                        | [ADR-0051](ADR-0051-u2-operating-net-burn-is-monthly.md)                                                            |
| U3  | Non-customer money in (bank interest, vendor refunds paid into the bank) counts in Cash Revenue, as OQ7 is worded. Financing inflows and transfers do not                                                      | [ADR-0052](ADR-0052-u3-what-counts-as-cash-revenue.md)                                                              |
| U4  | An invoice line counts in every month whose month-end falls inside its service period (snapshot method), not in the month it was invoiced                                                                      | [ADR-0055](ADR-0055-u4-which-month-an-invoice-line-belongs-to.md)                                                   |
| U5  | Zero exactly counts as out of cash (≤ 0, as OQ3 says "reaches zero")                                                                                                                                           | [ADR-0053](ADR-0053-u5-u6-u17-when-projected-cash-runs-out.md)                                                      |
| U6  | The first month at or below zero stands even if cash recovers later. The lowest balance is shown too                                                                                                           | [ADR-0053](ADR-0053-u5-u6-u17-when-projected-cash-runs-out.md)                                                      |
| U7  | The 3-month average gives the starting monthly Cash Revenue and Cash Burn. The cash balance starts from Available Cash                                                                                         | [ADR-0042](ADR-0042-d4-dates-cash-anchor-stale-data.md)                                                             |
| U8  | Base uses the 6-month window (the same months as current runway), so Base always sits between Best and Worst                                                                                                   | [ADR-0054](ADR-0054-u8-u16-base-window-and-growth-basis.md)                                                         |
| U9  | Backtest: no hard pass mark is invented. The report states the error in ending cash at 6 months for the practice company, and a suggested bar (within 15% of opening cash) for the owner to confirm            | `docs/engine/backtest.md`                                                                                           |
| U10 | The cap is checked for each forecast month. Each month records raw rate, cap and capped yes/no. The Action required list gets one Medium item per run naming the months                                        | [ADR-0058](ADR-0058-u10-u11-u13-how-flags-and-warnings-are-counted.md)                                              |
| U11 | The confidence label says whether the starting values include financing payments and how much per month. Nothing is removed from the baseline                                                                  | [ADR-0058](ADR-0058-u10-u11-u13-how-flags-and-warnings-are-counted.md)                                              |
| U12 | Stale = last successful sync more than 48 hours old                                                                                                                                                            | [ADR-0042](ADR-0042-d4-dates-cash-anchor-stale-data.md), [ADR-0059](ADR-0059-fixed-checks-priorities-thresholds.md) |
| U13 | "Warn once" = one open item for the revenue check, listing every month that trips it. Not one item per month                                                                                                   | [ADR-0058](ADR-0058-u10-u11-u13-how-flags-and-warnings-are-counted.md)                                              |
| U14 | Short history: use the months there are, with a warning                                                                                                                                                        | [ADR-0048](ADR-0048-short-history-growth-and-runway.md)                                                             |
| U15 | A month-over-month change is skipped when the earlier month is zero or negative. With no usable change the rate is unavailable, treated as 0% and flagged                                                      | [ADR-0048](ADR-0048-short-history-growth-and-runway.md)                                                             |
| U16 | One name on screen: "expense growth" for the founder, "cost growth" in the engine. It is measured on accrual Gross Burn and applied to Cash Burn, as the map says                                              | [ADR-0054](ADR-0054-u8-u16-base-window-and-growth-basis.md)                                                         |
| U17 | Projected balances are never floored at zero. Negative balances are shown                                                                                                                                      | [ADR-0053](ADR-0053-u5-u6-u17-when-projected-cash-runs-out.md)                                                      |
| U18 | Nothing is taken from the unread source S07. Driver drill-down is defined by [ADR-0047](ADR-0047-map-only-metrics-in-or-out.md) and the engine rules alone. Burn volatility is out of V1                       | [ADR-0047](ADR-0047-map-only-metrics-in-or-out.md)                                                                  |

## Why

- Where the owner's words can be read plainly, they are followed as written (U3, U5).
- Where they are silent, the choice is the one that keeps numbers traceable and never overstates runway.

## Consequences

- No unclear point is left open for the engine. Each choice is written into [`docs/engine/rules.md`](../engine/rules.md).
- All eighteen are provisional. Changing one means a new rules version and new golden numbers.

## Follow-ups

- U9: the owner confirms or replaces the suggested 15% bar.
