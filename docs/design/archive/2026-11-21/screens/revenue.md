# Screen spec · Revenue (S2.5.3)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

The subscription picture, laid out the way founders already read it in their payments tool: MRR, its growth, ARR, churn and subscribers at the top, then the customers behind them. When our MRR differs from the figure the founder sees in Stripe's own dashboard, the page says so and explains why, so there is no "is this the same number?" doubt. See [familiarity/stripe.md](../../../familiarity/stripe.md) and [vocabulary.md](../../../vocabulary.md).

## Where it lives

|            | URL                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------- |
| App        | `/revenue`                                                                                |
| Prototype  | `/prototype/revenue`                                                                      |
| Drill-down | `/revenue?drill=<metric>`, e.g. `?drill=mrr`; a customer row opens `?drill=customer:<id>` |

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Revenue                 Data as of 31 Oct 2026 ... |
|         | [MRR] [MRR growth] [ARR] [Churn] [Subscribers]     |
|         | (note) Why this differs from Stripe's dashboard    |
|         | +- MRR over time ---------+ +- MRR movement ------+|
|         | | line, 24 months         | | bars: new, expan-   ||
|         | |                         | | sion, contr., churn ||
|         | +-------------------------+ +---------------------+|
|         | +- Plan mix --------------+ +- Concentration -----+|
|         | +-------------------------+ +---------------------+|
|         | +- Customers --------------------------------------+|
|         | | Search  [Active][Cancelled][Starter]...  Export  ||
|         | +--------------------------------------------------+|
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Example values are from the prototype's mock data.

| Element             | Component from `@stratiq/ui`             | Data source                                                                                                                    | Behaviour                                                                                                                                                            |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page header         | PageHeader                               | Latest run                                                                                                                     | "Revenue" · data as-of and last-synced line                                                                                                                          |
| MRR                 | MetricCard, Num, Sparkline, Explain      | **MRR** (subscription invoice lines, net of discounts, recurring only, annual ÷ 12)                                            | "$17,200". Opens `?drill=mrr`                                                                                                                                        |
| MRR growth          | MetricCard, Num, Explain                 | MRR change vs the previous month, amount and percentage                                                                        | "+5.5% vs September"                                                                                                                                                 |
| ARR                 | MetricCard, Num, Explain                 | **ARR** = 12 × MRR                                                                                                             | "$206,400"                                                                                                                                                           |
| Churn               | MetricCard, Num, Explain                 | **MRR churn rate** (headline) and **Customer churn rate** (second line); **Churned MRR** in the drill-down                     | Shows "Not available" when opening MRR is zero, never 0%                                                                                                             |
| Active subscribers  | MetricCard, Num, Explain                 | Count of customers with an active subscription, and total customers                                                            | "10 of 12 customers"                                                                                                                                                 |
| Reconciliation note | Banner (tone: info, inline) with Explain | Difference between our MRR and the sum of active subscription prices as Stripe's dashboard shows it; the run lists the reasons | Shown only when the two differ. Lists each reason with its amount. "See the rows" opens the drill-down                                                               |
| MRR over time       | LineChart                                | Monthly MRR series                                                                                                             | Follows the date range; compare draws the previous period as a muted line                                                                                            |
| MRR movement        | BarChart                                 | **New MRR**, **Expansion MRR**, **Contraction MRR**, **Churned MRR** per month                                                 | Positive bars up, negative down. The bridge holds: previous + new + expansion − contraction − churned = this month                                                   |
| Plan mix            | BarChart (horizontal) + DataTable        | MRR and subscribers per plan                                                                                                   | Starter, Growth, Scale, Annual Growth. Annual Growth notes "$14,400 a year, counted as $1,200 a month"                                                               |
| Concentration       | Num, Explain                             | **Top customer concentration**, **Top-five concentration**                                                                     | "Your largest customer is 20.3% of MRR"                                                                                                                              |
| Customers           | DataTable, StatusPill, Chip              | Customers with plan, status, MRR, started, cancelled date                                                                      | Search; filter chips Active, Cancelled, and one per plan; sort; CSV export; pagination (10 per page). Row click opens the customer's invoice lines in the drill-down |

### Customers table (example rows)

| Customer                                                       | Plan          | Status    | MRR       |
| -------------------------------------------------------------- | ------------- | --------- | --------- |
| Juniper Bio                                                    | Scale         | Active    | $3,500    |
| Forge Mobility                                                 | Scale         | Active    | $3,500    |
| Granite Fintech                                                | Growth        | Active    | $1,800    |
| Delta Commerce                                                 | Growth        | Active    | $1,800    |
| Atlas Robotics                                                 | Growth        | Active    | $1,800    |
| Lumen Education                                                | Annual Growth | Active    | $1,200    |
| Keystone Ops, Harbor Climate, Evergreen Labs, Beacon Health AI | Starter       | Active    | $900 each |
| Ion Analytics, Cobalt Security                                 | Growth        | Cancelled | $0        |

## States

| State                                   | What the founder sees                                                                                                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty (Stripe not connected or skipped) | EmptyState: "Stripe is not connected" · "Connect Stripe to see MRR, churn and your customers. We only read; we never charge or change anything." · button "Connect Stripe" |
| Empty (connected, no subscriptions)     | EmptyState: "No subscriptions yet" · "MRR appears here when your first subscription invoice is paid."                                                                      |
| Loading                                 | Five card Skeletons, two chart Skeletons, eight table rows                                                                                                                 |
| Partial: first month only               | MRR growth and churn show "Not available yet" with "Needs two months of history." Charts show one point                                                                    |
| Partial: non-USD or test-mode records   | Banner (warning): "3 invoices are not in US dollars. They are stored but left out of these totals." with "View records"                                                    |
| Partial: usage or tiered prices         | Note under MRR: "Some usage-based prices are not included yet."                                                                                                            |
| Table: no match                         | "No customers match 'xyz'." with "Clear search"                                                                                                                            |
| Error                                   | ErrorState: "We couldn't load your revenue" · "Try again"                                                                                                                  |

## Copy

| Metric             | Plain-English line                                          | Technical term             |
| ------------------ | ----------------------------------------------------------- | -------------------------- |
| MRR                | "The subscription revenue you can expect every month."      | Monthly recurring revenue  |
| MRR growth         | "How much MRR changed since last month."                    | MRR growth                 |
| ARR                | "Your MRR over a full year: MRR × 12."                      | Annual recurring revenue   |
| Churn              | "The share of last month's MRR lost to customers who left." | MRR churn rate             |
| Active subscribers | "Customers paying for a plan right now."                    | Active subscribers         |
| Concentration      | "How much of your MRR depends on your largest customer."    | Top customer concentration |

Reconciliation note heading: "Why this differs from Stripe's dashboard". Example reasons: "Two cancelled customers (Ion Analytics, Cobalt Security) each paid a $1,800 invoice before cancelling. We don't count cancelled subscriptions: −$3,600." · "Lumen Education pays $14,400 once a year. We count it as $1,200 a month." Closing line: "Refunds and failed payments don't change MRR. They are cash events."

Section headings: "MRR over time", "What moved MRR", "Plan mix", "Customers". Export button: "Export CSV".

## Mobile notes

- Cards stack two per row (MRR full width first).
- Charts stack; MRR movement shows the last six months.
- The customers table shows Customer, Status and MRR; Plan and dates appear when a row is expanded. Filter chips scroll sideways.

## Built in

S9.3.2 (room), S9.3.4 (drill-down), S7 (Stripe data), S8 (MRR, ARR, churn rules and the reconciliation check).
