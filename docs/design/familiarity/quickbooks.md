# Familiarity study · QuickBooks

Back to the [design index](../README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

Block: S2.2.2. A pattern inventory of QuickBooks Online, in words.

**To verify in the sandbox once Intuit access exists.** This page is written from general knowledge of QuickBooks Online, not from a walkthrough. Intuit developer access was not available on 19–20 Nov 2026 ([spike S0.5.2 and S0.5.4](../../decisions/spikes/S0.5.2-and-S0.5.4-quickbooks.md)). Names and positions of controls may differ in the current version. There are no screenshots.

We borrow patterns and words. We never copy QuickBooks' colours, logo, fonts or exact screens ([keep vs renovate](../keep-vs-renovate.md)).

## Layout

| Pattern         | What founders are used to                                                                    | What we do with it                                                         | Where in our app |
| --------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------- |
| Left navigation | A long left menu: Dashboard, Transactions, Sales, Expenses, Reports, Payroll, Taxes and more | **Borrow** the left position. **Adapt** to six rooms, not a dozen          | Sidebar          |
| "+ New" button  | A button at the top of the menu to create an invoice, expense, bill, journal entry and so on | **Skip**. Founders do not create records in our app                        | Not in V1        |
| Search          | A top search for transactions and contacts                                                   | **Borrow**                                                                 | Top bar, Ctrl/⌘K |
| Privacy toggle  | A switch on the dashboard that hides amounts, for when someone is looking at the screen      | **Borrow**. Ours is "Hide numbers" and blurs every number in the whole app | Top bar          |
| Settings gear   | Company settings behind a gear icon at the top right                                         | **Adapt**. Settings is a sidebar entry at the bottom                       | Sidebar, bottom  |

## Dashboard widgets

| Pattern              | What founders are used to                                     | What we do with it                                                                              | Where in our app                       |
| -------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------- |
| Profit and loss      | A widget with income, expenses and net profit for a period    | **Borrow** the name and the three lines                                                         | Spending room: profit and loss summary |
| Expenses by category | A donut chart of spending by category with a period picker    | **Adapt**. Same name and the founder's own categories, as bars (easier to compare than a donut) | Spending room                          |
| Bank accounts        | A list of bank accounts with balances                         | **Adapt**. Cash today, with the accounts behind it in the drill-down                            | Cash & runway room                     |
| Invoices             | Paid, unpaid and overdue invoices                             | **Skip**. Unpaid invoices are never counted as cash; invoicing is out of V1                     | Not in V1                              |
| Sales                | A sales line chart over a period                              | **Adapt**. Revenue over time lives in the Revenue room                                          | Revenue room                           |
| Widget period picker | Each widget has its own period ("Last 30 days", "This month") | **Renovate**. One date range for the whole page, as in Stripe                                   | Top bar                                |

## Reports

| Pattern                            | What founders are used to                                                                          | What we do with it                                                                | Where in our app                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------- |
| Reports centre                     | A long catalogue of reports: Profit and Loss, Balance Sheet, Statement of Cash Flows and many more | **Renovate**. The rooms replace it. No report catalogue in V1                     | Cash & runway, Revenue, Spending |
| Report date range                  | Presets such as "This month", "Last quarter", "This year to date"                                  | **Borrow** the preset idea and words: Last 3 months, Last 12 months, Year to date | DateRangePicker                  |
| Compare to previous period or year | An option on a report that adds a comparison column                                                | **Borrow**: "Compare to previous period"                                          | Top bar                          |
| Click a number to see transactions | In a report, clicking an amount opens the list of transactions behind it                           | **Borrow**. This is our drill-down, on every number                               | Drill-down drawer                |
| Accrual or cash basis              | A switch on reports                                                                                | **Skip** as a switch. Each metric states its basis in "Show the maths"            | Explain pattern                  |

## Transactions and lists

| Pattern                        | What founders are used to                                            | What we do with it                                                                           | Where in our app |
| ------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------- |
| Bank feed "For review"         | Bank transactions waiting to be categorised or matched               | **Adapt** the idea of a to-do list into Action required. We never categorise for the founder | Action required  |
| Categories (chart of accounts) | The founder's own list of accounts and categories                    | **Borrow** their categories as they are. We never rename or regroup them                     | Spending room    |
| Uncategorised transactions     | "Uncategorized Expense", "Uncategorized Income", "Ask My Accountant" | **Borrow** the words. Over 10% becomes a Low item                                            | Action required  |
| Vendors                        | A list of who the company pays                                       | **Borrow** the word "vendors": top vendors                                                   | Spending room    |
| Export                         | Export a report or list to a spreadsheet                             | **Borrow**: CSV export                                                                       | DataTable        |

## What makes QuickBooks heavy, and what we leave out

QuickBooks is built for bookkeepers. It does everything, so everything is on screen. We read from it and do not replace it.

| Left out                                                            | Why                                               |
| ------------------------------------------------------------------- | ------------------------------------------------- |
| Double-entry screens, journal entries, the chart of accounts editor | Bookkeeping stays in QuickBooks                   |
| Bank reconciliation                                                 | Same                                              |
| Invoicing, bills, estimates, payments                               | We do not create records                          |
| Payroll, tax, mileage, time tracking                                | Outside an AI CFO's first job                     |
| The full reports catalogue and custom report builder                | The rooms answer the founder's questions directly |
| Per-widget date pickers                                             | One date range for the page                       |

## Where we differ on purpose

- **We look forward.** QuickBooks reports the past. Our headline is projected runway.
- **We are far simpler.** Six rooms, a handful of cards each.
- **We explain in plain English.** QuickBooks assumes accounting words. We put the plain sentence first.
