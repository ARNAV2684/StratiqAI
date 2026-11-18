# Familiarity study · Stripe

Back to the [design index](../README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

Block: S2.2.1. A pattern inventory of the Stripe dashboard, in words.

**No screenshots.** None were captured tonight: there was no browser session on the sandbox, and the sandbox is read-only. This inventory is built from the notes taken in the Stripe sandbox on 18 Nov 2026 and from the sandbox inventory ([spike S0.5.5](../../decisions/spikes/S0.5.5-stripe-sandbox-inventory.md)). Screenshots are added when Arnav walks through it.

We borrow patterns and words. We never copy Stripe's colours, logo, fonts or exact screens ([keep vs renovate](../keep-vs-renovate.md)).

## What a founder sees in the practice sandbox

| Thing         | Value                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Customers     | 12                                                                                                 |
| Plans         | 4: Starter ($900/month), Growth ($1,800/month), Scale ($3,500/month), Annual Growth ($14,400/year) |
| Subscriptions | 10 active, 2 cancelled                                                                             |
| MRR           | $17,200                                                                                            |
| ARR           | $206,400                                                                                           |
| Balance       | $32,840.40 pending                                                                                 |

Our Revenue room must show the same MRR and ARR for the practice company, or explain the difference.

## Layout

| Pattern                       | What founders are used to                                                                      | What we do with it                                                                               | Where in our app                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Left sidebar                  | Home, Balances, Transactions, Customers, Product catalogue, then pinned Shortcuts and Products | **Borrow** the left sidebar. **Adapt** the entries to our rooms                                  | Sidebar: Home, Cash & runway, Revenue, Spending, Scenarios, Ask |
| Pinned shortcuts              | Recently used pages pinned in the sidebar                                                      | **Skip** in V1. Six rooms need no shortcuts                                                      | Not in V1                                                       |
| Top search                    | One search box at the top that finds customers, payments and pages                             | **Borrow**. Ours finds pages, metrics, customers, vendors and questions for the AI CFO           | Top bar, Ctrl/⌘K                                                |
| "+" create button             | A button to create a payment, invoice, customer and so on                                      | **Skip**. Founders do not create records in our app; their data comes from Stripe and QuickBooks | Not in V1                                                       |
| Help, notifications, settings | Three icons at the top right                                                                   | **Borrow** the position. The bell counts open Action required items                              | Top bar, right side                                             |
| Sandbox banner                | A banner across the top saying this is a sandbox                                               | **Adapt**. Ours reads "Practice company · test data"                                             | Above the top bar on every page                                 |

## Home

| Pattern                    | What founders are used to                                   | What we do with it                                                           | Where in our app                |
| -------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------- |
| "Today" strip              | Today's volume and balance at the top of Home               | **Adapt** into the "since yesterday" brief: what changed since the last sync | Home, top                       |
| "Your overview" cards      | A grid of metric cards, each with a value and a small chart | **Borrow**. Our first four are cash, projected runway, Net Cash Burn and MRR | Home; every room                |
| One date range             | One date range control above the cards drives all of them   | **Borrow** exactly this behaviour                                            | Top bar                         |
| "Compare: previous period" | A switch that adds the previous period to each card         | **Borrow**. Our label: "Compare to previous period"                          | Top bar, next to the date range |
| "More details"             | A link on each card to the full report                      | **Borrow** the words. Ours opens the room or the drill-down drawer           | Every metric card               |

## Billing overview

| Pattern          | What founders are used to                               | What we do with it                                                                                                            | Where in our app  |
| ---------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Tabs             | Revenue, Usage, Subscribers, Trials, Churn, Collections | **Adapt**. One Revenue room with sections for revenue, subscribers and churn. Usage, Trials and Collections are skipped in V1 | Revenue room      |
| Headline numbers | MRR, MRR growth and ARR lead the page                   | **Borrow** the same three, with the same names, in the same order                                                             | Revenue room, top |
| Subscribers      | Active subscribers and a list by plan                   | **Borrow**. Active subscribers, plan mix, customers list                                                                      | Revenue room      |
| Churn            | Churned revenue and churn rate                          | **Borrow** the names: Churned MRR, MRR churn rate, Customer churn rate                                                        | Revenue room      |

## Lists and detail pages

| Pattern          | What founders are used to                                  | What we do with it                                                                     | Where in our app                                     |
| ---------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| List with search | A search box above every list                              | **Borrow**                                                                             | DataTable in every room and in the drill-down drawer |
| Filter chips     | Filters shown as chips that can be added and removed       | **Borrow**                                                                             | DataTable                                            |
| Export           | An "Export" button that downloads CSV                      | **Borrow**                                                                             | DataTable                                            |
| Status pills     | Small coloured labels: Active, Cancelled, Paid             | **Borrow** the pattern and the words, in our own colours                               | StatusPill                                           |
| Detail page      | A click on a row opens a page for that customer or payment | **Adapt**. V1 opens a drawer with the rows behind a number, not a full page per record | Drill-down drawer                                    |

## Where we differ on purpose

- **We look forward.** Stripe shows what happened. Our Home leads with projected runway.
- **We join two sources.** Stripe knows revenue. QuickBooks knows cash and costs. We show both together.
- **We explain.** Every number has a plain-English line, "Show the maths" and "Ask about this".
- **We say when we differ.** If our MRR is not the number in Stripe, the Revenue room carries a reconciliation note saying why (for example, annual plans are divided by 12 and cancelled subscriptions are left out).
