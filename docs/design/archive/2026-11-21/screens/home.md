# Screen spec · Home (S2.5.2)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

The page a founder opens every morning. In ten seconds it answers: how long does my cash last, how much do I have, how fast is it going, and how much is coming in. Then: what changed since yesterday, and what needs me. The forward-looking number (projected runway) comes first. This is the screen the [first-look test](../../../first-look-test.md) measures.

## Where it lives

|                | URL                                                         |
| -------------- | ----------------------------------------------------------- |
| App            | `/home`                                                     |
| Prototype      | `/prototype/home`                                           |
| Drill-down     | `/home?drill=<metric>` (see [drill-down.md](drill-down.md)) |
| Ask side panel | `/home?ask=1` (see [ask.md](ask.md))                        |

## Layout

Inside the AppShell (sidebar, top bar, practice-company Banner). Top to bottom: page header, the "Since yesterday" brief, four metric cards, the cash projection, then Action required and Ask side by side.

```
+---------+----------------------------------------------------+
| Sidebar | [Banner: Practice company · test data]             |
|  Home * | Search ...   [Last 12 months v] [Compare] (eye) ? ! |
|  Cash   +----------------------------------------------------+
|  Revenue| Home                    Data as of 31 Oct 2026 ... |
|  Spend. | +-- Since yesterday -------------------------------+|
|  Scen.  | | - MRR up $900 ...  - Cash down $1,840 ...       ||
|  Ask    | +--------------------------------------------------+|
|         | [Projected runway] [Cash] [Net Cash Burn] [MRR]    |
|         | +-- Cash projection (24 months) -------------------+|
|         | |  Base line, Best/Worst band, zero line           ||
|         | +--------------------------------------------------+|
| Action  | [Action required (top 3)]   [Ask the AI CFO]       |
| Connect.|                                                    |
| Settings|                                                    |
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Example values are from the prototype's mock data (Northwind Labs).

| Element                                 | Component from `@stratiq/ui`        | Data source                                                                                                                                       | Behaviour                                                                                                                                                                                             |
| --------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page header                             | PageHeader                          | Latest run: data as-of date, last sync time                                                                                                       | Title "Home". Subtitle "Data as of 31 Oct 2026 · Last synced 19 Nov 2026, 6:04 am"                                                                                                                    |
| "Since yesterday" brief                 | — (card with a list)                | Diff between the latest run and the previous day's run                                                                                            | 3–4 lines, biggest change first. Each number is a Num and opens its drill-down. The AI's wording arrives in S12; until then the lines are rule-written                                                |
| Projected runway card (headline, first) | MetricCard, Num, Explain            | **Projected Cash Runway** (Base): the month projected cash first reaches zero. Beside it: **Current Runway**. Under it: the Best and Worst months | Value "November 2027", sub-value "13 months from now". Secondary line "Current runway: 12.0 months". Range line "Best: August 2028 · Worst: May 2027". "More details" opens `?drill=projected-runway` |
| Cash card                               | MetricCard, Num, Sparkline, Explain | **Available Cash**; historical cash balance for the sparkline                                                                                     | "$412,600", comparison with the previous period, as-of date                                                                                                                                           |
| Net Cash Burn card                      | MetricCard, Num, Sparkline, Explain | **Net Cash Burn** for the latest complete month; monthly series for the sparkline                                                                 | "$36,200 in October". An increase is shown in the warning tone, a decrease in the good tone                                                                                                           |
| MRR card                                | MetricCard, Num, Sparkline, Explain | **MRR**; monthly MRR series                                                                                                                       | "$17,200", "+5.5% vs September". Sub-line "ARR $206,400 · 10 active subscribers"                                                                                                                      |
| Comparison on each card                 | MetricCard (`comparison` prop)      | The same metric for the previous period, from the run                                                                                             | Shown only when "Compare to previous period" is on. Arrow, percentage and "vs previous period" in words                                                                                               |
| Cash projection                         | ForecastChart                       | Forecast series from the latest run: Base, Best, Worst ending cash for 24 months; confidence label                                                | Base as a line, Best/Worst as a band, months 13–24 shaded "Lower confidence", a zero line, a marker on the month cash runs out. Keyboard-readable data table behind "View as table"                   |
| Confidence label                        | StatusPill + text                   | Run's confidence label                                                                                                                            | "Based on 24 months of history · growth not capped · no financing in the baseline"                                                                                                                    |
| Action required preview                 | — (list), StatusPill                | `action_items`, top 3 open by priority                                                                                                            | Each row: priority pill, message, "View". Footer link "See all (5)" to `/actions`                                                                                                                     |
| Ask entry                               | TextField, Chip, Button             | Suggested questions from the latest run                                                                                                           | Typing or choosing a chip opens the Ask side panel (`?ask=1`) with the question                                                                                                                       |
| Date range + compare                    | DateRangePicker (in the top bar)    | URL state                                                                                                                                         | Changes the comparison period and sparkline length. It never changes the forecast, which always starts from the latest run                                                                            |

Card order is fixed: Projected runway, Cash, Net Cash Burn, MRR.

## States

| State                                | What the founder sees                                                                                                                                          |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty (no run yet)                   | EmptyState: "Your numbers are on their way" · "We're still reading your books. This page fills in as soon as the first sync finishes." · button "See progress" |
| Loading                              | Skeleton for the brief, four card Skeletons, a chart Skeleton. The shell and header show at once                                                               |
| Partial: Stripe not connected        | MRR card shows "Not connected" with "Connect Stripe". Other cards are unaffected. The brief leaves out revenue lines                                           |
| Partial: under 6 months of history   | Runway card carries a warning pill "Lower confidence" and the line "Based on only 4 months of history"                                                         |
| Partial: cash lasts beyond 24 months | Runway card value "More than 24 months", sub-line "Lowest projected balance: $182,000 in March 2028"                                                           |
| Partial: stale data                  | Banner (warning): "Data may be out of date. The last sync failed on 18 Nov. We're showing your numbers as of 17 Nov." with "Refresh now"                       |
| Nothing changed                      | Brief shows "No changes since yesterday."                                                                                                                      |
| Error                                | ErrorState in place of the content: "We couldn't load your numbers" · "Your data is safe. Try again in a moment." · button "Try again"                         |

## Copy

| Where                  | Text                                                                                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brief heading          | "Since yesterday"                                                                                                                                                                             |
| Brief lines (examples) | "MRR is up $900: Harbor Climate started a Starter plan." · "Cash is down $1,840 after 6 new payments." · "Projected runway is unchanged: November 2027." · "1 new item needs your attention." |
| Runway card            | Title "Projected runway" · plain-English line "When your cash is expected to run out if things continue as they are."                                                                         |
| Cash card              | Title "Cash" · line "What is in your bank accounts today." · technical term "Available Cash"                                                                                                  |
| Net Cash Burn card     | Title "Net Cash Burn" · line "How much more left your bank than came in last month."                                                                                                          |
| MRR card               | Title "MRR" · line "The subscription revenue you can expect every month." · technical term "Monthly recurring revenue"                                                                        |
| Card footer            | "More details"                                                                                                                                                                                |
| Chart heading          | "Cash projection" · sub-line "The next 24 months, if things continue as they are."                                                                                                            |
| Chart legend           | "Base" · "Best to Worst range" · "Lower confidence (months 13–24)"                                                                                                                            |
| Actions heading        | "Action required" · empty: "Nothing needs you right now."                                                                                                                                     |
| Ask heading            | "Ask the AI CFO" (name read from `AI_CFO_NAME`) · placeholder "Ask about your numbers…"                                                                                                       |
| Suggested questions    | "Why did Net Cash Burn go up in October?" · "What is my biggest cost?" · "What happens to runway if growth slows?"                                                                            |

## Mobile notes

- One column. Order: brief, Projected runway, Cash, Net Cash Burn, MRR, chart, Action required, Ask.
- The four cards stay full size, never a carousel: all four must be found by scrolling, with the runway and cash cards on the first screen.
- The chart keeps its height (about 220px) and shows fewer month labels; "View as table" stays.
- The date range and the privacy toggle move into the top bar's menu; the bottom navigation holds Home, Cash, Revenue, Spending and More.

## Built in

S9.2 (S9.2.1 brief, S9.2.2 cards, S9.2.3 chart, S9.2.4 action preview), S9.4 (explain and data age), S12.6 (AI wording of the brief), S13.2.4 (bell count and preview).
