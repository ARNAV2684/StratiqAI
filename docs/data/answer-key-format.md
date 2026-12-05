# Answer key: file format and how the raw files are read

Back to the [data index](README.md) · the rules are in [`docs/engine/rules.md`](../engine/rules.md).

The answer key is `docs/data/answer-key.csv`. It is produced by `scripts/fixtures/answer-key/` (Python, standard library only), which reads the **raw** Stripe-shaped and QuickBooks-shaped fixtures and shares no code with the engine. The golden tests compare every row with the engine, to the cent, in both directions: a row in one and not in the other is a failure.

## Columns

`metric,period,scenario,value,unit,label`

- **metric**: a name from the tables below. A keyed metric carries, after the first colon, the ID of the row it is about, which never repeats: the cleaned row's ID (`mrr_by_customer:stripe:customer:cus_…`, `expense_by_category:qb:account:35`, `expense_by_vendor:qb:vendor:56`). Arnav, 29 Nov 2026: "By ID, name shown". Before that the key was the name, and two customers or vendors with the same name would have overwritten each other.
- **period**: a complete month `YYYY-MM`; `2026-11` for the current month to date (MRR family only); or `as-of` for figures on the as-of date.
- **scenario**: empty, or `base`, `best`, `worst`.
- **value**: an integer. Empty when the figure is unavailable (then unit is `unavailable`).
- **label**: for a keyed customer, plan, account or vendor row, the name a screen shows (the customer's or product's name, the account's full name, the vendor's display name, `no vendor`); empty for every other row.
- **unit**: `cents`, `bp` (basis points), `ppm` (parts per million), `count`, `flag` (0 or 1), `months_x100` (months × 100, rounded down), `yyyymm` (a month as the number 202611), or `unavailable`.

Rows are sorted by metric, then period, then scenario. Rows whose value would be zero **are** written for the fixed metrics; keyed metrics (`…:key`) are written only when the value is not zero.

## Metrics per complete month (scenario empty)

| Metric                                                                                                                                                                              | Unit                 | Rule (section of rules.md)                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------- |
| `cash_month_end`                                                                                                                                                                    | cents                | 2                                            |
| `cash_month_end_by_account:qb:account:<id>` (label: the bank account's name; written whenever the account has a line, zero included)                                                | cents                | 21                                           |
| `income`, `cogs`, `expenses`, `other_income`, `other_expenses`, `net_income`                                                                                                        | cents                | 3                                            |
| `expense_by_category:qb:account:<id>` (label: the account's full name)                                                                                                              | cents                | 3 (COGS, Expense and Other Expense accounts) |
| `expense_by_vendor:qb:vendor:<id>` or `qb:customer:<id>` (label: its display name); `expense_by_vendor:none` (label `no vendor`) for a line with no name, or a name on neither list | cents                | 3 (COGS and Expense accounts)                |
| `gross_burn`, `cash_burn`, `cash_revenue`, `operating_net_burn`, `net_cash_burn`                                                                                                    | cents                | 4                                            |
| `operating_cash_outflows`, `operating_cash_inflows`, `financing_outflows`, `financing_inflows`, `card_payments`                                                                     | cents                | 4                                            |
| `cash_revenue_by_customer:qb:customer:<id>` (label: the customer's display name); `cash_revenue_by_customer:none` (label `no customer`) for money in that names no customer         | cents                | 21                                           |
| `mrr`, `arr`                                                                                                                                                                        | cents                | 5                                            |
| `mrr_by_customer:stripe:customer:<id>`, `mrr_by_plan:stripe:product:<id>` (label: the customer's or product's name)                                                                 | cents                | 5                                            |
| `new_mrr`, `expansion_mrr`, `contraction_mrr`, `churned_mrr`                                                                                                                        | cents                | 6                                            |
| `active_customers`                                                                                                                                                                  | count                | 6 (customers with MRR above zero)            |
| `mrr_churn_rate`, `customer_churn_rate`, `top_customer_concentration`, `top3_concentration`, `top5_concentration`                                                                   | bp or unavailable    | 6                                            |
| `uncategorised_share`                                                                                                                                                               | bp                   | 9                                            |
| `uncategorised_flag`                                                                                                                                                                | flag                 | 9                                            |
| `revenue_check_gap`                                                                                                                                                                 | cents or unavailable | 12                                           |
| `revenue_check_warn`                                                                                                                                                                | flag                 | 12 (0 when unavailable)                      |
| `revenue_check_reason:<annual plan, one-off charges or timing>`                                                                                                                     | flag (1)             | 12, only in months that warn                 |

For the first complete month there is no earlier snapshot: the previous MRR is zero, every customer is new, and the two churn rates are unavailable.

## Metrics for the current month to date (period `2026-11`, scenario empty)

`mrr`, `arr`, `mrr_by_customer:…`, `mrr_by_plan:…`, `new_mrr`, `expansion_mrr`, `contraction_mrr`, `churned_mrr`, `active_customers`, `mrr_churn_rate`, `customer_churn_rate`, `top_customer_concentration`, `top3_concentration`, `top5_concentration`: the snapshot on the as-of date compared with the last complete month-end.

## Metrics on the as-of date (period `as-of`)

| Metric                                                                                                                               | Scenario          | Unit                        | Rule                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------- | --------------------------- | --------------------------------------------------------------------------------- |
| `available_cash`                                                                                                                     | empty             | cents                       | 2                                                                                 |
| `available_cash_by_account:qb:account:<id>` (label: the bank account's name; written whenever the account has a line, zero included) | empty             | cents                       | 21                                                                                |
| `cash_revenue_by_customer_12m:qb:customer:<id>` or `:none` (label as above)                                                          | empty             | cents                       | 21: the latest 12 complete months, or fewer                                       |
| `cash_revenue_12m_months`                                                                                                            | empty             | count                       | 21                                                                                |
| `history_months`                                                                                                                     | empty             | count                       | 1.6 (number of complete months)                                                   |
| `current_runway_average_net_cash_burn`                                                                                               | empty             | cents or unavailable        | 10 (unavailable with no complete month)                                           |
| `current_runway_months`                                                                                                              | empty             | months_x100 or unavailable  | 10                                                                                |
| `possible_duplicate_pairs`                                                                                                           | empty             | count                       | 8                                                                                 |
| `possible_duplicate:<QuickBooks ID of the later transaction>`                                                                        | empty             | cents (the absolute amount) | 8                                                                                 |
| `possible_double_refund_pairs`                                                                                                       | empty             | count                       | 14                                                                                |
| `possible_double_refund:<Stripe refund ID>`                                                                                          | empty             | cents (the refund's amount) | 14                                                                                |
| `opening_balance_entries`                                                                                                            | empty             | count                       | 1.10 (transactions)                                                               |
| `non_usd_ledger_lines`                                                                                                               | empty             | count                       | 1.7                                                                               |
| `non_usd_stripe_invoices`                                                                                                            | empty             | count                       | 1.7                                                                               |
| `test_mode_records`                                                                                                                  | empty             | count                       | 1.9 (left out by a live company; 0 for a test company)                            |
| `stripe_style_mrr`                                                                                                                   | empty             | cents                       | 12                                                                                |
| `stripe_mrr_gap`                                                                                                                     | empty             | cents                       | 12 (Stripe-style MRR − our MRR on the as-of date)                                 |
| `stripe_mrr_gap_<discount, price, no_invoice or ended>:<Stripe subscription ID>`                                                     | empty             | cents (label: the customer) | 12 (one part of the gap; only parts that are not zero; they add up to the gap)    |
| `rollforward_breaks`, `pnl_tieout_mismatches`, `cash_tieout_mismatches`                                                              | empty             | count                       | 13 (months × totals that differ; breaks are lines)                                |
| `growth_revenue_window:3m`, `:6m`, `:full` and `growth_cost_window:3m`, `:6m`, `:full`                                               | empty             | ppm or unavailable          | 11                                                                                |
| `forecast_start_cash_revenue`, `forecast_start_cash_burn`                                                                            | empty             | cents                       | 11 (R0, O0)                                                                       |
| `financing_in_baseline`                                                                                                              | empty             | cents                       | 11 (mean monthly financing outflows over the months used for the starting values) |
| `growth_revenue_raw`, `growth_cost_raw`                                                                                              | base, best, worst | ppm                         | 11 (the rate before caps; 0 when unavailable)                                     |
| `growth_revenue_month`, `growth_cost_month`                                                                                          | best, worst       | yyyymm or unavailable       | 11 (the month whose change gave the rate; unavailable when Base's rate was taken) |
| `growth_revenue_bound:<range_unavailable or set_to_base>`, `growth_cost_bound:…`                                                     | best, worst       | flag (1)                    | 11 (only when Base's rate was taken, and why)                                     |
| `projected_runway_status:<runs_out, more_than_24_months or out_of_cash_now>`                                                         | base, best, worst | flag (1)                    | 11                                                                                |
| `projected_runway_month`                                                                                                             | base, best, worst | yyyymm or unavailable       | 11 (only when it runs out)                                                        |
| `projected_runway_months_from_now`                                                                                                   | base, best, worst | count or unavailable        | 11 (`k` of that month)                                                            |
| `lowest_projected_balance`                                                                                                           | base, best, worst | cents                       | 11 (lowest ending cash over the 24 months)                                        |
| `lowest_projected_balance_month`                                                                                                     | base, best, worst | yyyymm                      | 11 (first month with that balance)                                                |
| `cash_flow_positive_month`                                                                                                           | base, best, worst | yyyymm or unavailable       | 11                                                                                |

With no complete month there is no forecast (rules.md section 11): the `forecast_start_*`, `financing_in_baseline` and per-scenario rows above are left out, and the growth windows are unavailable. The practice company has 24 complete months, so its key has them all.

## Forecast metrics (period = each of the 24 forecast months; scenario base, best, worst)

`forecast_cash_revenue`, `forecast_cash_burn`, `forecast_net_burn` (full-month `N(k)`), `forecast_ending_cash` (cents); `forecast_revenue_rate_used`, `forecast_cost_rate_used` (ppm); `forecast_revenue_capped`, `forecast_cost_capped` (flag).

## How the raw files are read (the cleaning rules)

The answer key applies the same cleaning rules the connectors will, written here so both sides agree.

**Company.** The practice company is a test company (test-mode Stripe records count). The data covers 1 Nov 2024 onward. The as-of date is the `EndPeriod` of the latest General Ledger report (19 Nov 2026).

**QuickBooks.**

- Accounts come from `quickbooks/accounts.json` (`AccountType`, `AccountSubType`, `Classification`, `ParentRef`).
- Bank accounts: `AccountType = Bank`.
- Cash-flow class of an account: `Bank` → cash; `Credit Card` → card; `Equity` with sub-type `OpeningBalanceEquity` → setup; other `Equity` → financing; `Long Term Liability` → financing; `Other Current Liability` with sub-type `LoanPayable`, `LineOfCredit` or `NotesPayable` → financing; sub-type `InterestPaid` → financing; everything else → operating.
- Uncategorised accounts: named `Uncategorized Income`, `Uncategorized Expense`, `Uncategorized Asset` or `Ask My Accountant`.
- Ledger lines come from `quickbooks/general-ledger/<month>.json`, one section per account. Each data row gives the date, the transaction type (its `id` is the QuickBooks transaction ID that groups the lines of one transaction), the number, the name (its `id` is the vendor), the memo, the split, the amount, the running balance and the currency. The "Beginning Balance" row is not a line.
- A line's name is a vendor when its `id` is in `quickbooks/vendors.json` (ID `qb:vendor:<Id>`) and a customer when it is in `quickbooks/customers.json` (`qb:customer:<Id>`), each with its `DisplayName`; any other name counts as no vendor, as the cleaner does.
- A transaction with a line on an Opening Balance Equity account is a setup entry.
- The amount is signed the way the account's own section shows it (positive increases the account).
- QuickBooks' own totals come from `quickbooks/profit-and-loss/<month>.json` (`Total Income`, `Total Cost of Goods Sold`, `Total Expenses`, `Total Other Income`, `Total Other Expenses`) and `quickbooks/balance-sheet/<month>.json` (`Total Bank Accounts`).

**Stripe.**

- Dates are the UTC date of each Unix timestamp. An invoice's date is `created`. A line's service period is `period.start` to `period.end` (end exclusive).
- A line is recurring when `type = subscription` and its price is `recurring`. Its net amount is `amount` minus the sum of `discount_amounts`. Its interval comes from `price.recurring`.
- A subscription's start is `start_date`; its end is `ended_at`. Its current price is `items.data[0].price` and its quantity `items.data[0].quantity`.
- A product's name comes from `products.json`, a customer's from `customers.json`.
- A refund comes from `refunds.json`: its date is `created`, and only `status = succeeded` in USD counts (section 14).
