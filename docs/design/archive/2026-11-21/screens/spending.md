# Screen spec · Spending (S2.5.3)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

Where the money goes, in the words and categories the founder already uses in their books: a short profit and loss, expenses by their own categories, the vendors they pay most, what repeats every month, and what moved since last month. It answers the first-look question "what is my biggest cost?". Far simpler than an accounting tool: no journals, no chart-of-accounts editing. See [familiarity/quickbooks.md](../../../familiarity/quickbooks.md).

## Where it lives

|            | URL                                                                              |
| ---------- | -------------------------------------------------------------------------------- |
| App        | `/spending`                                                                      |
| Prototype  | `/prototype/spending`                                                            |
| Drill-down | `/spending?drill=<metric>`, e.g. `?drill=category:payroll`, `?drill=vendor:<id>` |

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Spending                Data as of 31 Oct 2026 ... |
|         | +- Profit and loss ------+ +- Expenses by category+|
|         | | Income        $19,400  | | Payroll      ####### ||
|         | | Cost of goods  $4,100  | | Cloud & sw   ##      ||
|         | | Expenses      $48,200  | | Contractors  #       ||
|         | | Net          -$32,900  | | ...                  ||
|         | +------------------------+ +----------------------+|
|         | +- What moved since last month --------------------+|
|         | +--------------------------------------------------+|
|         | [Recurring expense]  (notice: uncategorised)       |
|         | +- Top vendors ------------------------------------+|
|         | | Search   [category chips]              Export    ||
|         | +--------------------------------------------------+|
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Example values are from the prototype's mock data. October's operating costs total $52,300 (Gross Burn): Payroll $31,400, Cloud & software $7,900, Contractors $5,600, Rent & office $3,200, Marketing $2,700, Other $1,500.

| Element                 | Component from `@stratiq/ui`             | Data source                                                                                                                                        | Behaviour                                                                                                                 |
| ----------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Page header             | PageHeader                               | Latest run                                                                                                                                         | "Spending" · data as-of and last-synced line                                                                              |
| Profit and loss summary | — (card with four rows), Num, Explain    | QuickBooks profit and loss, accrual: **Total Income**, **Cost of Goods Sold**, **Expenses**, **Net operating income**. Other Expenses are excluded | Each row opens its drill-down. Period follows the date range; compare adds a "previous period" column and a change column |
| Gross Burn tie          | Num, Explain                             | **Gross Burn** = Cost of Goods Sold + Expenses                                                                                                     | One line under the summary: "Cost of goods sold plus expenses is your Gross Burn: $52,300." Links to `/cash`              |
| Expenses by category    | BarChart (horizontal)                    | Expense totals by the founder's own top-level categories from their books                                                                          | Largest first. The largest bar carries the label "Biggest cost". Clicking a bar opens `?drill=category:<id>`              |
| Category trend          | LineChart (small, optional per category) | Monthly totals for the chosen category                                                                                                             | Shown inside the drill-down, not on the page                                                                              |
| What moved              | — (list), Num                            | Category and vendor changes vs the previous month, from the run                                                                                    | Up to 5 lines, biggest change first, each with amount and direction                                                       |
| Recurring expense       | MetricCard, Num, Explain                 | **Recurring expense**: accounts with activity in at least 3 of the last 6 complete months                                                          | "More details" lists the accounts                                                                                         |
| Uncategorised notice    | Banner (inline, info or warning)         | **Uncategorised notice**: share of transactions in uncategorised accounts, by count                                                                | Info under 10%; warning above 10%, linking to its Action required item. Uncategorised amounts stay in the totals          |
| Top vendors             | DataTable, Chip                          | Vendor totals for the period: vendor, category, payments count, total, share of spending                                                           | Search; filter chips per category; sort; CSV export; pagination. Row click opens the vendor's transactions                |

## States

| State                                   | What the founder sees                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Empty (QuickBooks not connected)        | EmptyState: "Connect QuickBooks to see your spending" · button "Connect QuickBooks"                                                                    |
| Empty (no expenses in the period)       | "No spending recorded in this period." with "Change the date range"                                                                                    |
| Loading                                 | Skeletons for the summary rows, six bars, the list and eight table rows                                                                                |
| Partial: books not closed for the month | Note: "October may still change. Your bookkeeper has not closed it yet." (shown when the latest month has recent edits)                                |
| Partial: uncategorised over 10%         | Warning Banner: "12% of October's transactions are uncategorised. Your totals are right, but the categories below are incomplete." with "View records" |
| Partial: recurring expense withheld     | Card shows "Not available yet" · "Needs 3 complete months of history."                                                                                 |
| Partial: non-USD rows                   | Banner: "2 transactions are not in US dollars. They are stored but left out of these totals."                                                          |
| Error                                   | ErrorState: "We couldn't load your spending" · "Try again"                                                                                             |

## Copy

| Where                    | Text                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Summary heading          | "Profit and loss" · sub-line "From your books, for the period you chose."                                                           |
| Rows                     | "Income" · "Cost of goods sold" · "Expenses" · "Net"                                                                                |
| Net, plain English       | "What is left after costs. Negative means you spent more than you earned."                                                          |
| Categories heading       | "Expenses by category" · sub-line "Your own categories from QuickBooks."                                                            |
| Biggest cost label       | "Biggest cost: Payroll, $31,400 (60% of spending)"                                                                                  |
| Moved heading            | "What moved since last month"                                                                                                       |
| Moved lines (examples)   | "Cloud & software is up $1,200: a larger hosting bill." · "Marketing is down $900." · "Contractors is up $600: one new contractor." |
| Recurring expense        | Title "Recurring expense" · line "Costs that come back most months."                                                                |
| Vendors heading          | "Top vendors" · columns "Vendor", "Category", "Payments", "Total", "Share"                                                          |
| Uncategorised, under 10% | "4% of transactions are uncategorised."                                                                                             |

## Mobile notes

- One column: profit and loss, categories, what moved, recurring expense, vendors.
- Category bars keep their labels above the bar so long names do not truncate.
- The vendor table shows Vendor and Total; other columns appear when a row is expanded.

## Built in

S9.3.3 (room), S9.3.4 (drill-down), S6 (QuickBooks data), S8 (Gross Burn, recurring expense, uncategorised notice).
