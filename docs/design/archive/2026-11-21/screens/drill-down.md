# Screen spec · Drill-down drawer and full table (S2.5.3)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

The promise behind every number: one click from the number to the rows it is made of. The drawer explains the number in plain English, shows how it adds up and lists the source rows from QuickBooks or Stripe. It is the same drawer everywhere: from a card, a chart point, a table cell, a "Since yesterday" line, an Action required item and a source chip in an AI CFO answer.

## Where it lives

|                                                          | URL                                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Drawer, on any room                                      | `<room>?drill=<metric>`, e.g. `/home?drill=mrr`, `/cash?drill=net-cash-burn` |
| Drawer at exact rows (from a source chip or action item) | `<room>?drill=<metric>&rows=<row-set id>`                                    |
| Full table                                               | `<room>/rows?metric=<metric>`                                                |
| Prototype                                                | The same, prefixed with `/prototype`                                         |

The drawer's state lives in the URL, so a link shared with a co-founder opens the same number, period and run. The browser's Back button closes the drawer.

## Layout

The drawer slides in from the right over the room, about 560px wide on desktop. The room behind it is dimmed and inert.

```
                         +--------------------------------------+
                         | MRR                              [x] |
   (room, dimmed)        | $17,200 · October 2026               |
                         | Data as of 31 Oct 2026 · Run #R-0412 |
                         |--------------------------------------|
                         | The subscription revenue you can     |
                         | expect every month.                  |
                         | [Show the maths]  [Ask about this]   |
                         |--------------------------------------|
                         | How this number is built             |
                         |  Starter x4            $3,600        |
                         |  Growth x3             $5,400        |
                         |  Scale x2              $7,000        |
                         |  Annual Growth x1      $1,200        |
                         |  Total                $17,200        |
                         |--------------------------------------|
                         | Rows behind this number (10)         |
                         | Search   [chips]          Export CSV |
                         | date | description | source | amount |
                         | ...                       < 1 2 >    |
                         |                    [Open full table] |
                         +--------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. The "How this number is built" lines and their total come from the run's breakdown for that metric; the drawer does not add them up.

| Element                  | Component from `@stratiq/ui`    | Data source                                                                                                                            | Behaviour                                                                                                                        |
| ------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Drawer                   | DrillDownDrawer                 | —                                                                                                                                      | Dialog with a title. Opens from any Num, "More details", chart point or source chip                                              |
| Header                   | — (inside the drawer), Num      | Metric name, value, period, run ID, data as-of date, from the run                                                                      | The value is the same Num as on the card and respects the privacy toggle                                                         |
| Explain block            | Explain                         | Metric definition: plain-English line, technical term, formula with this period's figures                                              | "Show the maths" expands the formula. "Ask about this" opens the Ask side panel pre-filled with this metric and run              |
| How this number is built | — (list), Num                   | The run's breakdown for the metric (components that add up to the value)                                                               | Each line can be clicked to filter the rows below to that component                                                              |
| Rows behind this number  | DataTable                       | Source rows linked to the metric in the run: date, description, source system (QuickBooks or Stripe), account/category or plan, amount | Search; filter chips (by source, by category or plan, "Left out" for flagged rows); sort; pagination (10 per page in the drawer) |
| Left-out rows            | StatusPill                      | Rows stored but not counted: non-USD, test mode, cancelled, duplicate suspect                                                          | Shown under the "Left out" chip with the reason, so nothing looks hidden                                                         |
| Export                   | Button                          | The filtered rows                                                                                                                      | "Export CSV" downloads what is shown, with the metric, period and run ID in the file's first lines                               |
| Open full table          | Button (secondary)              | —                                                                                                                                      | Opens the full-page table with the same filters                                                                                  |
| Close                    | Button (icon, labelled "Close") | —                                                                                                                                      | Also Esc, clicking the dimmed area, or the Back button                                                                           |

### Full table

The same DataTable on its own page under the room, with a PageHeader ("MRR · rows behind the number"), 50 rows per page, all columns, and a "Back to Revenue" link. Used when the founder wants to read or export hundreds of rows.

### Row columns by source

| Source                              | Columns                                                                                               |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| QuickBooks (cash, burns, spending)  | Date · Description · Account · Category · Amount                                                      |
| Stripe (MRR, ARR, churn, customers) | Period · Customer · Plan · Invoice line · Amount (monthly value)                                      |
| Forecast (projected runway)         | Month · Receipts · Outflows · Net burn · Ending cash (forecast rows, not source rows; a note says so) |

## States

| State                           | What the founder sees                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty                           | "No rows for this period." · "Try a longer date range."                                                                                           |
| Loading                         | Header shows at once from the card's value; Skeleton for the breakdown and six rows                                                               |
| Partial: some rows left out     | Note above the table: "2 rows are stored but not counted. See 'Left out'."                                                                        |
| Partial: rows from an older run | When opened from an AI CFO answer or an old link: Banner "You are looking at run #R-0398 from 12 Nov. Newer numbers exist." with "See the latest" |
| No search match                 | "No rows match 'xyz'." with "Clear search"                                                                                                        |
| Error                           | ErrorState inside the drawer: "We couldn't load these rows" · "Try again". The drawer stays open                                                  |
| Unknown metric in the URL       | The drawer does not open; a Toast says "That link is out of date."                                                                                |

## Copy

| Where               | Text                                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Section headings    | "How this number is built" · "Rows behind this number"                                                                                                         |
| Buttons             | "Show the maths" · "Hide the maths" · "Ask about this" · "Export CSV" · "Open full table" · "Close"                                                            |
| Run line            | "Data as of 31 Oct 2026 · Run #R-0412"                                                                                                                         |
| Maths example (MRR) | "MRR = recurring subscription invoice lines, after discounts, with annual plans ÷ 12. October: $3,600 + $5,400 + $7,000 + $1,200 = $17,200."                   |
| Forecast note       | "These are projected months, not transactions."                                                                                                                |
| Privacy on          | Numbers in the drawer are blurred like everywhere else; exports stay available and are not blurred, with a confirm: "The file will contain your real numbers." |

## Keyboard and accessibility

- Focus moves to the drawer's title when it opens and is trapped inside while it is open.
- Esc closes the drawer; focus returns to the element that opened it.
- The drawer is a dialog with an accessible name ("MRR details"). The table has a caption and column headers; sortable headers are buttons that announce the sort direction.
- Every Num that opens a drill-down is a real button or link, reachable by Tab, with the label "MRR, $17,200, show details".

## Mobile notes

- The drawer is full screen with a sticky header (metric, value, Close).
- The table shows two or three columns (date, description, amount); the rest appear when a row is expanded.
- "Open full table" is hidden on phones: the full-screen drawer is already the table.

## Built in

S9.3.4 (drawer and table), S9.4 (explain, "Ask about this", data age), S11.4.2 (source chips open the drawer at exact rows), S13.2.3 ("View records").
