# The "Revenue vs spending" health badge

Back to the [engine index](README.md).

Anshuman's rule (sent 6 Dec 2026, "Rule for Revenue vs Spend Growth vs Runway"). The engine owns it (`packages/engine/src/health-badge.ts`, `healthBadge`); the screens and Nova only show and explain it. It reads saved Base-case figures only and adds no saved number, so the rules version doesn't change for it.

**Inputs (Base case):** `rev_g` = `growth_revenue_raw`, `cost_g` = `growth_cost_raw`, `runway` = `projected_runway_months_from_now` (null when Base never runs out in the forecast, including "more than 24 months"), `cfp` = Base turns cash-flow positive (`cash_flow_positive_month`) before its ending cash reaches zero.

| Revenue against spending | Runway on Base                        | Badge                                    |
| ------------------------ | ------------------------------------- | ---------------------------------------- |
| `rev_g > cost_g`         | cash-flow positive, never out, or 18+ | green "Healthy"                          |
| `rev_g > cost_g`         | 12 to under 18 months                 | amber "Not fast enough yet"              |
| `rev_g > cost_g`         | under 12 months                       | red "Act now"                            |
| `cost_g >= rev_g`        | never out, or 18+                     | amber "Spending outpaces revenue"        |
| `cost_g >= rev_g`        | under 18 months                       | red "Act now: spending outpaces revenue" |

The thresholds (18 and 12 months) are `HEALTH_GREEN_MONTHS` and `HEALTH_RED_MONTHS`, in one place.

**Copy under the badge:** "Revenue grows {rev_g} a month vs spending {cost_g}. You {lose|make} {net burn} a month today. {Cash runs out in {month} | Cash-flow positive by {month}} on the base case." "Today" is Net Cash Burn in the last complete month. Where it shows: the "Revenue vs spending" card in Key insights (Command Center, Cash Forecast, Spending) and on Health Check.
