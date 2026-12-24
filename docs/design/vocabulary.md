# Founder vocabulary

Back to the [design index](README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

Block: S2.2.3. The words founders read every day in Stripe and QuickBooks, mapped to our metric names. Each name has one plain-English line, which is shown first on screen. The definitions come from the [engine rules digest](../reference/engine-rules-digest.md); if this page and the digest disagree, the digest wins.

**One name, one meaning, everywhere:** on screens, in emails and in the chat. Names are written exactly as in the "Our name" column, capitals included.

## Cash and runway

| Founder's word                               | Our name                     | Plain-English line                                                                                 | Comes from            | Room                                      |
| -------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------------- |
| "Cash", "bank balance", "what's in the bank" | **Available Cash**           | Money in your bank accounts today. Credit cards, loans and unpaid invoices are not counted.        | QuickBooks            | Home, Cash & runway                       |
| "Runway", "how long have we got"             | **Projected runway**         | The month your cash is projected to reach zero, if growth and spending continue as they have been. | QuickBooks (forecast) | Home, Cash & runway                       |
| "Runway" (the simple version)                | **Current runway**           | How many months your cash would last at your average burn over the last 6 months.                  | QuickBooks            | Home, Cash & runway (beside the headline) |
| "Lowest point"                               | **Lowest projected balance** | The smallest cash balance in the 24-month projection.                                              | QuickBooks (forecast) | Cash & runway                             |
| "When do we break even"                      | **Cash-flow-positive month** | The first projected month where more cash comes in than goes out.                                  | QuickBooks (forecast) | Cash & runway                             |

### Projected runway and current runway

- **Projected runway is the headline.** It rolls cash forward month by month for 24 months, starting from the last complete month and applying your own average growth rates from the last 12 months (capped; ADR-0111). It answers "when does the money run out if things keep changing the way they have?"
- **Current runway sits beside it** as a reference: Available Cash ÷ the 6-month average Net Cash Burn. It assumes nothing changes.
- **The words on screen, in emails and from Nova** (Anshuman's review of 23 Dec 2026, items 02 and 03). The app's are in one place, `apps/app/src/lib/format/month-words.ts`:

| When                                          | Say                                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Cash lasts the 24 months, or turns positive   | "24+ months if past growth continues", with "cash-flow positive by {month}" beside it when there is one. Never "never runs out" |
| Cash runs out                                 | "12 months if past growth continues", with the month beside it                                                                  |
| Current runway                                | "9.79 months at today's burn, if nothing changes"                                                                               |
| Not burning cash                              | "You're not burning cash right now." No month figure                                                                            |
| What Base assumes, 13 or more complete months | "Forecast: assumes revenue and spending keep growing at their average rate from the last 12 months"                             |
| What Base assumes, a shorter history          | "… at their average rate over your 8 months of history"                                                                         |
| A growth rate the cap held back               | "20% (capped from 77.5%), then 10% from month 13"; in the month table "money in capped", "money out capped" or "both capped"    |
| Nova's greeting                               | "At today's burn, cash lasts 9.79 months. If past growth continues, it lasts 12 months."                                        |

- **Why projected comes first.** A growing company's costs and revenue both move. A flat average hides that. If the two differ, that is a useful signal, so both are shown and both are labelled.
- **When cash does not run out** within 24 months, we say "24+ months" and show the lowest projected balance. We never invent a date.
- **Short history.** With fewer than 6 complete months, runway still shows, with a lower-confidence warning.

## The four burns

Nothing is ever labelled plain "Net Burn". The definitions are locked; a founder cannot change them.

| Founder's word                                    | Our name               | Plain-English line                                                                                                                                                          | Comes from                 | Room                    |
| ------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------- |
| "Expenses", "costs", "what we spend" (on the P&L) | **Gross Burn**         | What the business cost to run this month, from your profit and loss: cost of goods sold plus operating expenses.                                                            | QuickBooks (P&L, accrual)  | Cash & runway, Spending |
| "Money out"                                       | **Cash Burn**          | All the money that left your bank accounts, including loan payments, interest and owner payouts. Credit card payments and transfers between your own accounts are left out. | QuickBooks (bank accounts) | Cash & runway           |
| "Burn", "operating burn"                          | **Operating Net Burn** | What running the business cost in cash: operating money out minus operating money in, with all financing and equipment purchases left out.                                  | QuickBooks (bank accounts) | Cash & runway           |
| "Net burn", "burn rate"                           | **Net Cash Burn**      | How much your cash went down: all money out minus money in from the business. This is the burn that runway uses.                                                            | QuickBooks (bank accounts) | Home, Cash & runway     |
| "Money in", "collections"                         | **Cash Revenue**       | Money that came into your bank accounts from the business. Transfers, loans and investor money are left out.                                                                | QuickBooks (bank accounts) | Cash & runway           |

A month where more came in than went out keeps its real, negative burn. It is never rounded to zero.

## Revenue

| Founder's word                        | Our name                            | Plain-English line                                                                                                                                                                                                                                                                                                                 | Comes from                          | Room              |
| ------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------- |
| "Revenue", "income", "sales"          | **Revenue**                         | What you earned this month, from your profit and loss.                                                                                                                                                                                                                                                                             | QuickBooks (P&L Total Income)       | Revenue, Spending |
| "MRR"                                 | **MRR** (monthly recurring revenue) | What your subscribers are billed each month for their plans, after discounts. Annual plans count as one twelfth a month.                                                                                                                                                                                                           | Stripe (subscription invoice lines) | Home, Revenue     |
| "MRR growth"                          | **MRR growth**                      | How much MRR changed compared with the previous month.                                                                                                                                                                                                                                                                             | Stripe                              | Revenue           |
| "ARR"                                 | **ARR** (annual recurring revenue)  | Your MRR multiplied by 12.                                                                                                                                                                                                                                                                                                         | Stripe                              | Revenue           |
| "Churn", "churned revenue"            | **Churned MRR**                     | The MRR you lost from customers whose last subscription ended.                                                                                                                                                                                                                                                                     | Stripe                              | Revenue           |
| "Churn rate", "revenue churn"         | **MRR churn rate**                  | The share of last month's MRR lost to customers who left. Downgrades are not churn.                                                                                                                                                                                                                                                | Stripe                              | Revenue           |
| "Customer churn", "logo churn"        | **Customer churn rate**             | The share of your customers at the start of the month who left.                                                                                                                                                                                                                                                                    | Stripe                              | Revenue           |
| "Upgrades", "expansion"               | **Expansion MRR**                   | Extra MRR from existing customers who now pay more.                                                                                                                                                                                                                                                                                | Stripe                              | Revenue           |
| "Downgrades"                          | **Contraction MRR**                 | MRR lost from existing customers who now pay less but stayed.                                                                                                                                                                                                                                                                      | Stripe                              | Revenue           |
| "Subscribers", "active subscriptions" | **Active subscribers**              | Customers with at least one active subscription.                                                                                                                                                                                                                                                                                   | Stripe                              | Revenue           |
| "Biggest customer"                    | **Top customer concentration**      | The share of your MRR that comes from your largest customer.                                                                                                                                                                                                                                                                       | Stripe                              | Revenue           |
| "Top five customers"                  | **Top-five concentration**          | The share of your MRR that comes from your five largest customers.                                                                                                                                                                                                                                                                 | Stripe                              | Revenue           |
| "Plans", "pricing"                    | **Plan mix**                        | How your MRR splits across your plans.                                                                                                                                                                                                                                                                                             | Stripe                              | Revenue           |
| "Stripe's MRR"                        | **Stripe-style MRR**                | MRR the way Stripe's dashboard counts it: each active or past-due subscription at its current price, with no discounts. Shown beside ours, with every cent of the difference explained.                                                                                                                                            |
| "Why is it different from Stripe"     | **MRR gap reasons**                 | Each cent of the difference has one of four reasons: **Discount** (we count what the customer pays after discounts), **Price** (the plan or quantity changed and isn't invoiced yet), **No invoice yet** (a new subscription not billed yet) and **Ended** (Stripe stopped counting it while its last invoice still covers today). |

Refunds and failed payments do not change MRR. They are cash events, not changes to a plan.

## Spending

| Founder's word                              | Our name                       | Plain-English line                                                                           | Comes from | Room                      |
| ------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------- | ---------- | ------------------------- |
| "P&L", "profit and loss"                    | **Profit and loss**            | What you earned, what you spent, and what was left over.                                     | QuickBooks | Spending                  |
| "Expenses by category"                      | **Expenses by category**       | Where the money went, in your own QuickBooks categories.                                     | QuickBooks | Spending                  |
| "Fixed costs", "subscriptions and salaries" | **Recurring expense**          | Costs that show up most months: categories with spending in at least 3 of the last 6 months. | QuickBooks | Spending                  |
| "Vendors", "suppliers", "who we pay"        | **Top vendors**                | Who you paid the most.                                                                       | QuickBooks | Spending                  |
| "Uncategorized"                             | **Uncategorised transactions** | Transactions in QuickBooks that have no category yet. They are still counted in your totals. | QuickBooks | Spending, Action required |

## Scenarios and confidence

| Founder's word           | Our name         | Plain-English line                                                                                                                                   | Comes from   | Room                           |
| ------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------ |
| "Forecast", "the plan"   | **Base**         | Where your cash is heading if growth and spending continue as your own history shows.                                                                | Engine run   | Home, Scenarios                |
| "Best case", "upside"    | **Best**         | The most favourable growth rates your history shows: highest revenue growth, lowest spending growth.                                                 | Engine run   | Scenarios                      |
| "Worst case", "downside" | **Worst**        | The least favourable growth rates your history shows: lowest revenue growth, highest spending growth.                                                | Engine run   | Scenarios                      |
| "What if"                | **Custom**       | Your own what-if. Change growth and see the chart move. It shows on this chart only and is not your base forecast.                                   | Trial run    | Scenarios                      |
| "How sure are you"       | **Confidence**   | How much history the projection used, whether a growth rate was capped, and whether financing is in the baseline. Months 13–24 are lower confidence. | Engine run   | Home, Cash & runway, Scenarios |
| "Growth cap"             | **Growth cap**   | The most a projected month can grow or shrink: 20% for months 1–12, 10% for months 13–24.                                                            | Engine rules | Scenarios                      |
| "Was the forecast right" | **Track record** | How often our past forecasts got your cash right: "Cash calls within 10%: N of M".                                                                   |
| "Its prediction"         | **Cash call**    | What Base said, at the end of a past month, your cash would be three months later. A hit when it lands within 10% of what the bank then held.        |
| "Test the forecast"      | **Back-test**    | We rerun the forecast as if it were an earlier date and compare it with what really happened.                                                        |

## Data age and attention

| Founder's word                   | Our name                         | Plain-English line                                                                                                                                                                               | Comes from   | Room                    |
| -------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ----------------------- |
| "Is this up to date"             | **Data as of**                   | The last day covered by the numbers on this page.                                                                                                                                                | Engine run   | Every page              |
| "Last sync"                      | **Last synced**                  | When we last read your Stripe and QuickBooks.                                                                                                                                                    | Sync jobs    | Every page, Connections |
| "Alerts", "to-dos", "For review" | **Action required**              | Things that need your attention, most important first.                                                                                                                                           | Fixed checks | Home, Action required   |
| "Urgent"                         | **High**                         | Fix now: a broken connection, out-of-date data, a failed sync or a failed data check.                                                                                                            | Fixed checks | Action required         |
| "Should look at"                 | **Medium**                       | Check soon: a possible duplicate, a revenue mismatch over 10%, a capped growth rate, a bank account to confirm, non-USD records.                                                                 | Fixed checks | Action required         |
| "When you have time"             | **Low**                          | Good to know: uncategorised transactions over 10%, an opening-balance entry, test-mode records ignored.                                                                                          | Fixed checks | Action required         |
| "Did we refund twice"            | **Possible double refund**       | A bank payment that repeats a Stripe refund of the same amount within 10 days. Stripe already took the refund from your payout, so the money may have gone out twice. Flagged and still counted. |
| "What's going well"              | **Good news**                    | Things moving your way: a plan whose MRR grew, a vendor that cost less, or yearly plans that brought cash in early. Biggest first.                                                               |
| "Sandbox", "test mode"           | **Practice company · test data** | You are looking at a made-up company, so nothing here is real money.                                                                                                                             | Company flag | Banner on every page    |

## Words we avoid

| Avoid                                                     | Use instead                                | Why                                                                            |
| --------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| "Net Burn" on its own                                     | Operating Net Burn or Net Cash Burn        | Two different numbers; the owner ruled that neither is called plain "Net Burn" |
| "Runway" on its own                                       | Projected runway or Current runway         | Two different numbers                                                          |
| "EBITDA", "accrual", "working capital" with no plain line | The plain sentence first, the term second  | Plain English first                                                            |
| "Sandbox"                                                 | "Practice company · test data"             | Our own words for our own banner                                               |
| "Nova" or any other assistant name                        | "AI CFO", read from `AI_CFO_NAME`          | [ADR-0029](../decisions/ADR-0029-ai-cfo-name-and-voice.md)                     |
| "Alert", "warning" for list items                         | "Action required" with High, Medium or Low | One name for one list                                                          |
| "Sync error 500" and other codes                          | What happened and what to do next          | Calm, plain messages                                                           |
