# Metrics

Back to the [engine index](../README.md). One page per V1 metric, generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`.

Rules version: 2026.12.05-2.

| Metric | Technical name | Rule |
| --- | --- | --- |
| [Cash today](available_cash.md) | Available Cash (book balance) | section 2 |
| [Cash at each month-end](cash_month_end.md) | Historical cash balance | section 2 |
| [Cash by bank account](cash_by_account.md) | Bank balance by account | section 21 |
| [Revenue and spending summary](pnl.md) | Profit and loss view (accrual) | section 3 |
| [Spending by category](expenses_by_category.md) | Expenses by account | section 3 |
| [Spending by vendor](expenses_by_vendor.md) | Expenses by counterparty | section 3 |
| [Gross Burn](gross_burn.md) | Accrual gross burn (COGS + operating expenses) | section 4 |
| [Cash Burn](cash_burn.md) | Gross cash outflow | section 4 |
| [Cash Revenue](cash_revenue.md) | Operating cash receipts | section 4 |
| [Money in by customer](cash_revenue_by_customer.md) | Cash Revenue by customer (QuickBooks) | section 21 |
| [Operating Net Burn](operating_net_burn.md) | Net operating cash burn | section 4 |
| [Net Cash Burn](net_cash_burn.md) | Net cash burn (what runway uses) | section 4 |
| [Monthly recurring revenue](mrr.md) | MRR | section 5 |
| [Annual recurring revenue](arr.md) | ARR | section 5 |
| [New, expansion, contraction and churned MRR](mrr_movements.md) | MRR bridge | section 6 |
| [MRR growth](mrr_growth.md) | Month-over-month MRR growth rate | section 5 |
| [Churn](churn_rates.md) | MRR churn rate and customer churn rate | section 6 |
| [Customer concentration](customer_concentration.md) | Top customer, top-three and top-five share of MRR | section 6 |
| [What changed](drivers.md) | Revenue and cost drivers | section 7 |
| [Possible duplicates](possible_duplicates.md) | Look-alike transactions | section 8 |
| [Refunds that may be taken twice](possible_double_refunds.md) | Stripe refund repeated by a bank payment | section 14 |
| [Uncategorised transactions](uncategorised_notice.md) | Uncategorized transaction share | section 9 |
| [Current runway](current_runway.md) | Cash ÷ 6-month average Net Cash Burn | section 10 |
| [Runway danger line](runway_danger_cash.md) | 3 × the 6-month average Net Cash Burn | section 10 |
| [Cash forecast](forecast.md) | 24-month monthly projection (Base, Best, Worst) | section 11 |
| [Lower confidence, month by month](forecast_lower_confidence.md) | Forecast confidence flag per month | section 11 |
| [Projected runway](projected_runway.md) | First forecast month with cash at or below zero | section 11 |
| [Stripe against QuickBooks revenue](revenue_check.md) | Stripe MRR vs QBO revenue variance | section 12 |
| [Our MRR against Stripe's](stripe_mrr_comparison.md) | MRR reconciliation with Stripe's dashboard figure | section 12 |
| [What moved this month](insights.md) | Insight facts (top movers) | section 15 |
| [Good news](good_news.md) | Positive movers | section 16 |
| [AI and cloud spend](ai_cloud_spend.md) | Vendor group view (ADR-0047) | section 17 |
| [Cash calls within 10%](track_record.md) | Forecast track record (replayed back-test) | section 18 |
| [Data checks](data_checks.md) | Roll-forward and tie-out checks | section 13 |
| [Opening balance entries](opening_balance_notice.md) | Setup entries | section 1 |
| [Records not in US dollars](non_usd_notice.md) | Non-USD records | section 1 |
| [Bank accounts to confirm](bank_account_notice.md) | Cash account confirmation | section 2 |
| [Test-mode records ignored](test_mode_notice.md) | Stripe test-mode records | section 1 |
