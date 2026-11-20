# Screen spec · Cash & runway (S2.5.3)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

The full answer to "how much cash do I have, how fast is it going and when does it run out?". It shows the cash in the bank, the four burns side by side so the founder can see how they differ, both runways with how sure we are, and the month-by-month forecast behind the headline.

## Where it lives

|            | URL                                                 |
| ---------- | --------------------------------------------------- |
| App        | `/cash`                                             |
| Prototype  | `/prototype/cash`                                   |
| Drill-down | `/cash?drill=<metric>`, e.g. `?drill=net-cash-burn` |

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Cash & runway           Data as of 31 Oct 2026 ... |
|         | +- Runway -----------------+ +- Cash today -------+|
|         | | Projected: November 2027 | | $412,600           ||
|         | | Current: 12.0 months     | | as of 31 Oct 2026  ||
|         | | Best / Worst · confidence| | 3 bank accounts    ||
|         | +--------------------------+ +--------------------+|
|         | [Gross Burn] [Cash Burn] [Operating Net Burn]      |
|         |                           [Net Cash Burn]          |
|         | +- Cash so far and projected ----------------------+|
|         | | history (area) | forecast (band)                 ||
|         | +--------------------------------------------------+|
|         | Lowest projected balance                           |
|         | +- Forecast table (24 months) ---------------------+|
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Example values are from the prototype's mock data.

| Element                     | Component from `@stratiq/ui`            | Data source                                                                                            | Behaviour                                                                                                                                                                                   |
| --------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page header                 | PageHeader                              | Latest run                                                                                             | "Cash & runway" · "Data as of 31 Oct 2026 · Last synced 19 Nov 2026, 6:04 am"                                                                                                               |
| Projected runway (headline) | MetricCard (large), Num, Explain        | **Projected Cash Runway**, Base                                                                        | "November 2027 · 13 months from now". Opens `?drill=projected-runway`                                                                                                                       |
| Range                       | — (two lines inside the card)           | Projected Cash Runway, Best and Worst                                                                  | "Best: August 2028 · Worst: May 2027"                                                                                                                                                       |
| Current runway              | Num, Explain                            | **Current Runway** = Available Cash ÷ 6-month average Net Cash Burn                                    | "12.0 months" with "Cash ÷ average Net Cash Burn of $34,400 over the last 6 complete months". Labelled "for reference"                                                                      |
| Confidence label            | StatusPill + text                       | Run's confidence label: months of history, capped or not, financing in baseline or not                 | Normal, or "Lower confidence" (warning tone)                                                                                                                                                |
| Cash today                  | MetricCard, Num, Explain                | **Available Cash** with its as-of date                                                                 | "$412,600 · as of 31 Oct 2026"                                                                                                                                                              |
| Bank accounts list          | — (list), Num, StatusPill               | Closing balance per approved cash account                                                              | Account name, last four digits, balance. An unconfirmed account shows a "To confirm" pill linking to its Action required item                                                               |
| Four burns                  | Grid of 4 MetricCard, each with Explain | **Gross Burn**, **Cash Burn**, **Operating Net Burn**, **Net Cash Burn** for the latest complete month | Always these four names, in this order. Each has its plain-English line always visible (not hidden behind a tooltip). The Net Cash Burn card carries a small tag "Used for runway"          |
| Cash Revenue line           | Num                                     | **Cash Revenue**                                                                                       | Small line under the burns: "Cash Revenue in October: $18,700" so Cash Burn − Cash Revenue = Net Cash Burn can be read                                                                      |
| Cash history                | AreaChart                               | Historical cash balance, month-end, up to 24 months                                                    | Follows the date range. "View as table"                                                                                                                                                     |
| Cash projection             | ForecastChart                           | Forecast ending cash: Base, Best, Worst, 24 months                                                     | Same chart as Home, taller, drawn to the right of the history                                                                                                                               |
| Lowest projected balance    | Num                                     | Lowest Base ending cash within 24 months and its month                                                 | "$0 reached in November 2027", or the real lowest figure when cash lasts                                                                                                                    |
| Forecast table              | DataTable                               | Forecast rows from the run                                                                             | 24 rows: Month, Receipts, Outflows, Net burn, Ending cash. Months 13–24 carry a "Lower confidence" marker. A capped month carries a flag: "Growth capped at 20% (raw rate 31%)". Export CSV |
| Scenario link               | Button (secondary)                      | —                                                                                                      | "Try a scenario" opens `/scenarios`                                                                                                                                                         |

The forecast table's column is headed "Net burn (projected)": it is projected outflows less projected receipts. Nothing on the page is labelled plain "Net Burn" as a metric name.

## States

| State                                     | What the founder sees                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Empty (QuickBooks not connected)          | EmptyState: "Connect QuickBooks to see your cash" · "Cash, burn and runway come from your books." · button "Connect QuickBooks" |
| Loading                                   | Skeletons for the runway block, the cash card, four burn cards, the chart and eight table rows                                  |
| Partial: under 6 months of history        | Runway shows, with "Lower confidence" and "Based on only 4 complete months. This gets steadier as more months arrive."          |
| Partial: cash lasts beyond 24 months      | Headline "More than 24 months" · "Lowest projected balance: $182,000 in March 2028". No invented date                           |
| Partial: average burn is zero or negative | Current runway shows "Not running down" with "On average, more cash came in than went out over the last 6 months."              |
| Partial: a bank account to confirm        | Banner (warning): "One account may be a bank account. Confirm it so your cash is complete." with "Review"                       |
| Partial: a month with missing data        | The month shows "Unknown" in tables and a gap in the chart, never $0                                                            |
| Error                                     | ErrorState: "We couldn't load your cash numbers" · "Try again"                                                                  |

## Copy

| Metric             | Plain-English line (always shown)                                             | Technical term        |
| ------------------ | ----------------------------------------------------------------------------- | --------------------- |
| Projected runway   | "When your cash is expected to run out if things continue as they are."       | Projected Cash Runway |
| Current runway     | "How long today's cash lasts at your recent average spending."                | Current Runway        |
| Cash               | "What is in your bank accounts today. Credit cards and loans are not cash."   | Available Cash        |
| Gross Burn         | "What it cost to run the business, from your profit and loss."                | Gross Burn (accrual)  |
| Cash Burn          | "All the money that left your bank accounts, including loan payments."        | Cash Burn             |
| Operating Net Burn | "Money out less money in from running the business, with financing left out." | Operating Net Burn    |
| Net Cash Burn      | "How much more left your bank than came in. Runway uses this one."            | Net Cash Burn         |

Other strings: section headings "Runway", "Cash today", "Your four burns", "Cash so far and projected", "Forecast, month by month". Burns intro: "Four ways of measuring spending. Each answers a different question." Lower-confidence note: "Months 13–24 are less certain."

## Mobile notes

- One column: runway block, cash today, the four burns (stacked, each with its line), chart, lowest balance, forecast table.
- The forecast table shows Month and Ending cash by default; tapping a row expands Receipts, Outflows and Net burn.
- Bank accounts collapse behind "3 bank accounts".

## Built in

S9.3.1 (room), S9.3.4 (drill-down), S9.4 (explain, data age), S8 (runs and forecast supply the data).
