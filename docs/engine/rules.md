# Engine rules, written out exactly

Back to the [engine index](README.md).

This page is the exact wording of every V1 calculation. The engine (`packages/engine`) and the independent answer key (`scripts/fixtures/answer-key/`) are both written from this page and from nothing else, so a disagreement between them is a real finding. Each rule names the decision that settled it: `L13`/`L14` are locked in the plan, `OQn` is the owner's questionnaire answer, `ADR-00nn` is a provisional decision taken on 19–20 Nov 2026.

Rules version: **`2026.12.24-1`** (24 Dec 2026: Base grows at the mean of the last 12 month-over-month changes instead of the full history, ADR-0111; before it, `2026.12.23-1`, 23 Dec 2026: income and expense accounts start again from zero each financial year, so the account roll-forward (section 13) no longer calls that a gap; before it, `2026.12.06-1`, 6 Dec 2026: the cloud words of AI and cloud spend (section 17) also take "hosting" and "cloudstack", so a hosting company such as Cloudstack Hosting counts; before it, `2026.12.05-2`, 5 Dec 2026: equipment and other fixed assets are their own `investing` class, out of Operating Net Burn and still in Cash Burn and Cash Revenue, ADR-0102; before it, `2026.12.05-1`: the Cash-Flow Projection Logic Spec, ADR-0101: no forecast under 6 complete months, Base from the full history, the forecast starts from the last complete month, a cash-flow-positive runway status, a per-scenario over-cap flag; before that, `2026.11.29-1`).

## 1. Ground rules

1. **Money is integer cents.** No floating-point money anywhere.
2. **Rounding.** Whenever a division is needed, round half away from zero (2.5 → 3, −2.5 → −3). Runway in months is the one exception: it is rounded **down** to two decimals, so runway is never overstated.
3. **Rates.** A growth rate is stored in parts per million (ppm): 20% = 200,000 ppm. A share (churn, concentration, variance) is stored in basis points (bp): 10% = 1,000 bp.
4. **Dates** are UTC calendar dates. A Stripe timestamp becomes the UTC date it falls on.
5. **The "as of" date** is an input. The engine never reads the clock.
6. **Complete months.** A month is complete when its first day is on or after the first day the data covers and its last day is on or before the as-of date. Only complete months feed a monthly metric. The month that contains the as-of date (when the as-of date is not its last day) is "the current month" and is never complete.
7. **USD only (OQ17).** A row whose currency is not `usd` is stored, flagged and left out of every sum. Nothing is converted.
8. **Deleted rows** (`deleted_at` set) are left out of every sum.
9. **Test mode (OQ18).** A live company ignores Stripe rows with `livemode = false`. A test company (the practice company) counts them. Every run saves how many it left out (`test_mode_records`, a count, as of the run): the company's stored Stripe subscriptions, invoices and invoice lines (`stripe_subscriptions`, `stripe_invoices`, `stripe_invoice_lines`) with `livemode = false`; always 0 for a test company (S13 chunk C, for the check catalogue's `test_mode_ignored`). No existing number changes, so the rules version stays.
10. **Setup entries.** A QuickBooks transaction with any line marked `is_opening_balance` is a setup entry. It changes account balances (so it is in cash) and counts as nothing else: not revenue, not burn, not financing.

**Fine print** (each point was a question raised while the answer key was written; the reading below is the rule):

- Non-USD rows are dropped before anything else: sums, the roll-forward check, and transaction counts.
- Setup entries are left out of the profit and loss sums too.
- A transaction's counterparty is the first one named on its lines.
- An average is rounded to the cent (or to the ppm) before it is used in a further division. Each month-over-month rate is rounded to a whole ppm, then the mean is rounded again.
- A "strictly above 10%" test is always done exactly (count × 10 > total), never on a rounded percentage.
- Look-alikes: the amount is the plain sum of the transaction's bank and card lines as the ledger signs them. "Nearest earlier" means the latest date, then the highest ID. The current part-month is included; setup entries are not.

## 2. Cash

- **Bank accounts** are the accounts marked `is_bank`. Credit cards and loans are never cash (OR2).
- **Balance of one account on a date** = the `balance_cents` of its last ledger line dated on or before that date (lines ordered by date, then `line_order`). An account with no line yet is left out (unknown, never zero).
- **Available Cash** (the cash card, also "estimated cash today", ADR-0047) = the sum of the bank accounts' balances on the as-of date, shown with that date.
- **Month-end cash** = the same sum on the last day of each complete month.
- Real negative balances are kept. There is no cash floor (OQ12).

## 3. Profit and loss view (accrual)

For one month, over the ledger lines dated in that month:

- **Income** = sum of `amount_cents` on accounts of type `Income`.
- **COGS** = sum on `Cost of Goods Sold` accounts. **Expenses** = sum on `Expense` accounts.
- **Other income** = sum on `Other Income`. **Other expenses** = sum on `Other Expense`.
- **Net income** = Income − COGS − Expenses + Other income − Other expenses.
- **Expenses by category** = the same sums per account (COGS, Expense and Other Expense accounts), using the founder's own account names.
- **Expenses by vendor** = the same lines (COGS and Expense accounts) grouped by `counterparty_id`; lines with no counterparty are grouped as "no vendor".

## 4. The four burns (OQ7)

**Gross Burn** (accrual) = COGS + Expenses of the month. Other Expenses are left out, always.

The three cash measures come from classifying every transaction. Each account carries a `cash_flow_class`: `cash` (bank accounts), `card` (credit cards), `financing` (loans, equity, owner payouts, interest), `setup` (Opening Balance Equity), `investing` (QuickBooks `Fixed Asset` accounts: equipment, furniture, vehicles, buildings; ADR-0102) or `operating` (everything else, `Other Asset` accounts such as deposits included).

For each transaction (all ledger lines sharing a `txn_id`) dated in the month, that is not a setup entry:

1. Work out each non-cash line's **debit value**: `amount_cents` for an account whose classification is Asset or Expense, and `−amount_cents` for Liability, Equity or Revenue.
2. **If the transaction has a line on a bank account** it is a bank transaction. Group its other lines by their account's class and add up the debit values per class. A positive total is **money out** for that class; a negative total is **money in**. (Netting inside one class means only money that really moved is counted: a Stripe deposit of sales less fees is one operating inflow of the net amount.) A transaction whose lines are all on bank accounts is a transfer between own accounts and counts as nothing.
3. **Else, if it has a line on a credit-card account** it is a card transaction. Group its other lines (not card, not cash) by class and add up the debit values per class. The total is a **card purchase** for that class (a negative total is a card refund and reduces purchases).
4. Any other transaction (a bill, an invoice, a journal entry that touches neither bank nor card) moves no cash.

Then, for the month:

| Name                    | Rule                                                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operating cash outflows | bank money out of class `operating` + card purchases of class `operating`                                                                                               |
| Operating cash inflows  | bank money in of class `operating`                                                                                                                                      |
| Financing outflows      | bank money out of class `financing` + card purchases of class `financing`                                                                                               |
| Financing inflows       | bank money in of class `financing`                                                                                                                                      |
| Investing outflows      | bank money out of class `investing` + card purchases of class `investing` (buying equipment and other fixed assets, ADR-0102)                                           |
| Investing inflows       | bank money in of class `investing` (selling equipment and other fixed assets)                                                                                           |
| Card payments           | bank money out of class `card` (left out of every burn: the purchase was counted when it was made)                                                                      |
| **Cash Burn**           | Operating cash outflows + Financing outflows + Investing outflows                                                                                                       |
| **Cash Revenue**        | Operating cash inflows + Investing inflows (financing inflows and transfers are left out; bank interest received and vendor refunds paid into the bank count, ADR-0052) |
| **Operating Net Burn**  | Operating cash outflows − Operating cash inflows. A calendar month (ADR-0051). Investing money is left out (ADR-0102)                                                   |
| **Net Cash Burn**       | Cash Burn − Cash Revenue                                                                                                                                                |

Negative results are kept as they are (a month where more came in than went out). A card settlement booked straight to an expense account, with no card account in the books, is an ordinary bank payment and counts (ADR-0050).

## 5. MRR (OQ2)

MRR is a snapshot on a date: the last day of each complete month, and the as-of date for the current month ("to date").

For each Stripe subscription in USD (after the test-mode rule):

1. The subscription **counts on date D** when `start_date ≤ D` and (`ended_date` is empty or `ended_date ≥ D`). A subscription that ended on the 31st still counts on the 31st, so its loss shows in the next month.
2. Take its invoice lines that are recurring (`is_recurring`), not prorations, in USD, on invoices whose status is `paid`, `open` or `uncollectible` (Arnav, 19 Nov 2026: a payment Stripe gave up on does not change MRR while the subscription is active), and whose service period covers D (`period_start_date ≤ D < period_end_date`). If lines from more than one invoice cover D, use the lines of the latest invoice (by `invoice_date`, then by ID).
3. Each line's monthly value = `amount_net_cents` (after discounts, without tax) ÷ the number of months in its billing interval (`interval_count` for monthly prices, `12 × interval_count` for yearly). Lines on weekly or daily prices are left out and reported as a coverage gap.
4. The subscription's MRR is the sum of those monthly values. **MRR** is the sum over subscriptions, also kept per customer and per product (plan).

Refunds, failed payments, one-off lines and tax never change MRR. **ARR** = 12 × MRR.

**MRR growth** (bp, `mrr_growth`) = (this month's MRR − the month before's) ÷ the month before's, rounded half away from zero. Complete months only, from the second (Arnav, 2 Dec 2026: "Complete months only"); the month under way has none. Unavailable when the month before had no MRR (S10 chunk E0). **MRR compared with any earlier month** (Revenue, Arnav, 8 Dec 2026) follows the same rule on two saved months, `mrrChange` in the engine: it is worked out when the page is drawn, not saved.

## 6. Churn, expansion and concentration

Compare the month's snapshot with the snapshot one month earlier (for the current month: the as-of snapshot against the last complete month-end).

- **New MRR** = MRR of customers with none before. **Expansion** = sum of increases, **Contraction** = sum of decreases (as a positive number), among customers with MRR in both. **Churned MRR** = the earlier MRR of customers with MRR before and none now.
- Bridge: previous + new + expansion − contraction − churned = current.
- **MRR churn rate** (bp) = churned MRR ÷ previous MRR. **Customer churn rate** (bp) = customers lost ÷ customers with MRR before. Both are unavailable when the previous figure is zero.
- **Top customer concentration** (bp) = largest customer MRR ÷ total MRR. **Top three** (`top3_concentration`) = the three largest (all, if fewer) ÷ total, for the check catalogue's customer concentration (Arnav, 30 Nov 2026: "Top 3 bring in over half"; S13 chunk C). **Top five** = the five largest (all, if fewer) ÷ total. Unavailable when MRR is zero. Adding top three changes no existing number, so the rules version stays.

## 7. Drivers (ADR-0047)

For each complete month against the month before: the change in MRR per customer and per plan, and the change in accrual cost per category (account) and per vendor. Each list is ranked by the size of the change, largest first (ties: by ID).

## 8. Possible duplicates (L14, OQ6, ADR-0056)

Look at every bank transaction and card transaction that has a counterparty. Its amount is the net movement on its bank and card lines. Two transactions are look-alikes when they have the same counterparty, the same signed amount, different transaction IDs, and dates at most **10 days** apart. Each later transaction is paired with the nearest earlier one.

Look-alikes are **flagged and still counted**: both stay in every sum, and the notice changes no number. The flag carries the amount, so the screen can say what burn would be if it is a true double.

## 9. Uncategorised notice

Per complete month: transactions with any line on an account marked `is_uncategorised` ÷ all transactions in the month (setup entries left out). A Low item when the share is strictly above 10%.

## 10. Current runway (OQ3, L14, ADR-0048)

- Average = the mean monthly Net Cash Burn of the 6 latest complete months. With fewer than 6 complete months, the mean of those there are, with a lower-confidence warning. With none, unavailable.
- If the average is zero or negative: no runway figure (status `not_burning`). The screens and Nova say "Cash-flow positive" and show Available Cash with it (Cash-Flow Projection Logic Spec section 5, ADR-0101).
- Current runway is historical: it still shows under 6 complete months (with the warning), even though the forecast below does not.
- **Current runway** (months, two decimals, rounded down) = Available Cash ÷ average. Zero when cash is zero or below.
- **The runway danger line** (cents, `runway_danger_cash`) = 3 × the average: three months of cash at today's burn, the line the runway chart draws (S9.6.6). Unavailable when there is no figure to multiply: not burning cash, or no complete month (S10 chunk E0).

## 11. The forecast (OQ3, OQ8, OQ9, ADR-0053, ADR-0101)

Let `n` be the number of complete months and `L` the last one.

**Monthly history used:** Income and Gross Burn (accrual, for growth rates); Cash Revenue and Cash Burn (for the starting values). Growth rates come from accrual figures and starting levels from cash figures; the two are never mixed at the dollar level (Spec section 1).

**Six complete months first (Spec section 3, ADR-0101).** With fewer than 6 complete months there is no forecast: no starting values, no Base, Best, Worst or Custom line, no projected runway and no cash-flow-positive month. The run saves `forecast_status:insufficient_data`; otherwise `forecast_status:ready`. A complete month with no activity still counts (a month is complete by the dates the data covers, section 1, not by what happened in it). This replaces ADR-0048's short-history forecast.

**Growth rate over a window.** A window of `w` months is the `w` latest complete months and so holds `w − 1` month-over-month changes. For each change where the earlier month's figure is above zero: rate = (later − earlier) ÷ earlier, in ppm. The window's rate is the mean of those rates. Changes whose earlier month is zero or negative are skipped. With no usable change the rate is unavailable.

- Windows: **3 months** (needs `n ≥ 3`), **6 months** (needs `n ≥ 6`), **last 12 changes** (saved as `last12`; see below, needs `n ≥ 2`), **full history** (all complete months, needs `n ≥ 2`).
- **The last 12 changes** are the changes into the 12 latest complete months, so they need 13 complete months. With fewer than 13, every change there is (`n − 1` of them), which is then the same as the full history. A change that is skipped (its earlier month is zero or below) **still counts as one of the 12**: the window is never stretched further back to replace it. The run saves how many changes the window holds, skipped ones included, as `growth_base_changes` (12, or `n − 1` with a shorter history), whenever there is a forecast.
- Revenue growth uses Income; cost growth uses Gross Burn.

**Scenarios.**

| Scenario  | Revenue growth                                                  | Cost growth                                     |
| --------- | --------------------------------------------------------------- | ----------------------------------------------- |
| **Base**  | the mean of the last 12 changes (ADR-0111)                      | the same                                        |
| **Best**  | the highest single month's change in the last 6 complete months | the lowest single month's change, the same way  |
| **Worst** | the lowest single month's change in the last 6 complete months  | the highest single month's change, the same way |

With exactly 6 complete months the last 12 changes, the full history and the 6-month window are the same changes. The `3m`, `6m` and `full` windows are still worked out and saved, for information only; no scenario uses them. An unavailable rate counts as 0% and is flagged.

**Worst and Best (since 4 Dec 2026; Cash-Flow Projection Logic Spec section 8, agreed with Anshuman on 2 Dec, polish item 15).** Each of the 6 latest complete months has one change, against the month before it, with the same rule as the windows (a change whose earlier month is zero or below is skipped). With exactly 6 months of history the earliest month has no month before it, so there are 5 changes. Revenue and cost are chosen on their own, so their months can differ. The chosen rate is held for every forecast month, under the same caps. On a tie the earlier month is recorded. Two guards, each saved as a flag, take Base's rate instead:

- `range_unavailable`: fewer than 2 usable changes in those months for that series;
- `set_to_base`: the month's rate is on the wrong side of Base (Worst above it, Best below it), so Worst is never better than Base nor Best worse.

Each saved run records the month each Worst and Best rate came from (`growth_revenue_month`, `growth_cost_month`), so the screens and Nova can say "your worst month, May 2026".

**Caps (OQ9).** For forecast month `k`: the cap is 20% (200,000 ppm) for `k` = 1–12 and 10% (100,000 ppm) for `k` = 13–24 (kept on 5 Dec 2026, ADR-0101 D1). The rate used is the raw rate held between −cap and +cap. Each forecast month records the raw rate, the cap and whether it was capped, for revenue and for cost separately.

**Over-cap flag (Spec sections 3 and 8).** When a scenario's raw rate for a series is above 20% either way (`|raw| > 200,000` ppm), the run saves `growth_revenue_over_cap` or `growth_cost_over_cap` = 1 under that scenario, so the screens and Nova can name the case and the series ("Worst: spending growth is above the 20% monthly limit"). Nothing is saved when it isn't.

**Starting values (Spec section 4, ADR-0101 D2).** `R0` = Cash Revenue and `O0` = Cash Burn of the last complete month `L`. "Financing in the baseline" is month `L`'s financing outflows. The month under way is never used: it would understate a month the growth rates measure whole.

**Roll forward**, for `k` = 1 to 24 (month `L + k`):

- `R(k) = R(k−1) × (1 + revenue rate used in month k)`; `O(k) = O(k−1) × (1 + cost rate used in month k)`; each rounded to the cent.
- Projected net burn `N(k) = O(k) − R(k)`.
- Projected ending cash `E(k) = E(k−1) − N(k)`, starting from `E(0)` = Available Cash on the as-of date.
- **The month already under way.** When the as-of date falls inside month `L + 1`, only the days still left in it are projected: `N(1)` is multiplied by (days in the month − day of the as-of date) ÷ days in the month before it is taken from cash. `R(1)` and `O(1)` themselves stay full-month figures.

**Projected runway (the headline).** Per scenario, the first status that fits, in this order:

1. `out_of_cash_now`: Available Cash is already zero or below.
2. `runs_out`: the first forecast month whose ending cash is zero or below (zero exactly counts, ADR-0053). The first such month stands even if cash recovers later, and even if the company turns cash-flow positive afterwards.
3. `cash_flow_positive`: cash never reaches zero and some forecast month has `N(k) < 0`. The screens say "Not applicable: cash-flow positive by" that month (Spec section 5). The month is the cash-flow-positive month below.
4. `more_than_24_months`: neither. Shown with the lowest projected balance and its month.

**Cash-flow-positive month** (supporting) = the first forecast month where `N(k) < 0`.

**Confidence.** Months 1–12 are "standard", months 13–24 "lower" (Spec section 6: confidence falls the further out it runs). The label also says how many months of history were used, whether any rate was capped, and whether the starting values contain financing payments (and how much per month). Every run saves each month's label as `forecast_lower_confidence` (1 = lower), once per month for every case, since the rule is the same for each (S10 chunk E0).

**Limits, said with every forecast (Spec section 6).** Not a free-cash-flow model (capital spend isn't split out); loan payments and owner payouts inside Cash Burn are grown at the same rate as the rest of spending; growth extends the company's own past trend and knows nothing of planned hires or signed contracts; seasonality isn't modelled; accrual and cash timing drift apart further out, so confidence falls with distance. The Cash Forecast shows these words ("What this forecast doesn't know"); Nova saying them is a later chunk. No number changes.

**Custom (trial run).** The same roll-forward with the founder's revenue growth, cost growth and two caps (S10 chunk C). Like the other lines, there is none under 6 complete months. An input left out follows Base: Base's two rates, and the standard 20% and 10% caps. A cap is whole ppm, 0 or more. It returns its own series and can never change Base, Best, Worst or any card. Once a company has saved a what-if (S10), every run redraws its latest version on the new numbers and saves the line under the scenario `custom`, with each month's hire cost (`forecast_hire_cost`); the run's assumptions version becomes `L13-L14+custom.v<n>`. A trial run on a saved run's figures gives exactly the same line. No existing number changes, so the rules version stays.

**Where each scenario's rates come from** (Arnav, 19 Nov 2026; ADR-0054, amended by ADR-0101): every scenario records the window that gave its revenue rate and its cost rate. Base is always `last12` (since 24 Dec 2026, ADR-0111; `full` before it); Worst and Best are `6m` when a month gave the rate, or Base's `last12` when a guard took Base's rate.

## 12. Our number against Stripe's and QuickBooks' (OQ10)

Nothing in this section changes a number: it compares ours with the figures a founder sees in Stripe and QuickBooks, and says why they differ. The plain-English version for the app and the AI is [differences.md](differences.md).

**Revenue check (S8.6.2)**, per complete month:

- Gap = |QuickBooks Income − MRR| (Income from section 3, MRR the month-end snapshot from section 5). Unavailable when MRR is zero; it never uses Cash Revenue.
- It **warns** when gap × 10 > MRR (strictly more than 10%, worked exactly). At exactly 10% it does not warn.
- The reason, only in a month that warns, looks at the Stripe invoice lines (USD, on a USD invoice, not deleted, after the test-mode rule) on invoices **dated in that month**, whatever the invoice's status:
  1. **"annual plan"** when a recurring line on a yearly price was invoiced that month (the whole year is booked as income at once);
  2. else **"one-off charges"** when a non-recurring line was invoiced that month;
  3. else **"timing"**.
- The gap, the warning and the reason are saved with every run, with the invoice lines behind the reason. The founder's Medium item comes in S13 (Arnav, 30 Nov 2026: "Record it now, alert in S13").

**MRR against Stripe's own figure (S8.6.1)**, on the as-of date:

- **Stripe-style MRR** = for each subscription (USD, not deleted, after the test-mode rule) whose status is `active` or `past_due`: its current price (even when Stripe has archived the price record) × quantity, divided by the months in the price's interval (`interval_count`, or 12 × it for yearly prices), rounded half away from zero. No discounts. Weekly and daily prices are left out, as in MRR.
- **The gap** = Stripe-style MRR − our MRR on the as-of date (section 5). Positive when Stripe shows more.
- **Every cent of the gap is explained, per subscription.** For each subscription, with `S` its Stripe-style value (0 when Stripe doesn't count it) and, when our MRR counts it on the as-of date, `O` its MRR and `G` the same lines before discounts (each line's `amount_cents` ÷ its months, rounded as MRR's are):
  - our MRR counts no line of it today, but Stripe does: **no invoice yet**, `S`;
  - Stripe no longer counts it (any status other than `active` or `past_due`: it ended, or Stripe stopped billing it) while its last invoice still covers today: **ended**, `−O`;
  - otherwise both count it, and the gap splits in two: **discount** = `G − O`, and **price** (the price today differs from the last invoice: a plan change or a quantity change not yet invoiced, or an invoice amended by hand) = `S − G`. One subscription can have both.
- Parts that are zero are left out. The parts add up to the whole gap, to the cent (a test checks; the answer key checks it on its own too).

## 13. Data checks

- **Account roll-forward:** for each account, each line's balance must equal the previous line's balance plus its amount. A break is a High "data check failed" item.
  - **A new financial year is no break.** QuickBooks starts Income, Cost of Goods Sold, Expense, Other Income and Other Expense accounts again from zero on the first day of each financial year. A break on one of these accounts is a **fresh start** when the line's balance equals its own amount and the line before it is in an earlier month. The financial year's first month is read from the books: the calendar month that the most fresh starts can share (each can share any month beginning after the line before it, up to its own line's month), the earliest in the calendar on a tie. A fresh start that can share that month is not a break; any other still is.
  - Every other account (bank, card, asset, liability, equity) carries its balance over the year, so the rule above never applies to it.
- **P&L tie-out:** for each complete month, the ledger's Income, COGS, Expenses, Other income and Other expenses must equal QuickBooks' own P&L totals.
- **Balance-sheet cash tie-out:** month-end cash must equal the balance sheet's bank total.

## 14. Possible double refunds (S8.5.2)

Stripe takes a refund out of the next payout, so the bank deposit that payout becomes is already net of it. A separate payment out of the bank for the same refund takes the money out a second time (Northstar's $500 refund to Delta Commerce, April 2026). Arnav, 29 Nov 2026: "Add that check now".

- Look at every Stripe refund that succeeded (`status = succeeded`), in USD, not deleted, after the test-mode rule.
- A QuickBooks transaction **repeats** a refund when it has a line on a bank account, is not a setup entry, its bank lines together move money **out** by exactly the refund's amount, and it is dated at most **10 days** before or after the refund (the look-alike window, L14).
- Refunds are taken in date order (then by ID). Each is paired with the repeating transaction fewest days away (then the earlier date, then the lower ID) that no earlier refund took. A refund with none is not flagged.
- Like look-alikes, a double refund is **flagged and still counted**: the bank payment stays in every sum, and the notice changes no number. The flag carries the amount, so a screen can say what cash and burn would be if the payment was a mistake.

## 15. Insight facts (S8.8.4)

The two insights the screens write as sentences ("Spending rose 12% in October: Northgate Contracting +$8,648, …"). Each compares one month with the month before and names its top movers. Nothing here changes a number.

- **Spending:** the last complete month against the month before (needs 2 complete months). The total is Gross Burn (section 4). The movers are vendors, by their COGS and Expense lines (section 7's vendor drivers); "no vendor" is left out.
- **Revenue:** the month under way (MRR to date, section 5) against the last complete month, marked **in flight**; with no month under way, the last complete month against the one before. The total is MRR. The movers are customers, by their MRR.
- A mover is a vendor or customer whose figure changed (change = this month − the month before; a missing figure is zero). The **top 4** are kept, largest change by size first, ties by ID.
- The **share** of a change is change × 10,000 ÷ |the month before|, in basis points, rounded half away from zero; unavailable when the month before is zero.
- Saved with every run, in the insight's month: the total (`insight_<area>_total`), the change and its share (`insight_<area>_change`, `insight_<area>_change_bp`) and the in-flight flag (`insight_<area>_in_flight`); the month before's total (`insight_<area>_previous_total`) is saved in **that** month, so it also names the month compared with. Per mover, filed by its ID with its name: its change (`insight_<area>_mover`), its rank 1–4 (`_mover_rank`), its share (`_mover_bp`), the month before's figure (`_mover_previous`) and this month's (`_mover_current`).

## 16. Good-news facts (S8.8.5)

Positive moves, for S13's good-news items. Every one is saved, ranked by size within its kind, largest first, ties by ID (Arnav, 30 Nov 2026: "All of them, biggest first"); S13 decides which become items.

- **A plan growing** (`plan_growing`), in the revenue insight's month (section 15): a plan (Stripe product) whose MRR rose; the amount is the rise.
- **A cost falling** (`cost_falling`), in the spending insight's month: a vendor whose COGS and Expense figure fell ("no vendor" left out); the amount is the fall, as a positive figure.
- **Annual plans bringing cash forward** (`annual_cash_forward`), in the last complete month, per customer: the recurring lines on a yearly price on its **paid** invoices dated that month (USD, on a USD invoice, not deleted, after the test-mode rule). Each line brings forward its amount after discounts less one month of it (the amount ÷ the price's months, rounded as MRR's are); the customer's amount is their sum.
- Plans growing and costs falling also carry the share of the move (section 15's rule; for a fall, the fall over the month before).
- Saved per item, filed by the plan's, vendor's or customer's ID with its name: `good_news_<kind>` (the amount) and `good_news_<kind>_rank`, and `good_news_<kind>_bp` for the first two kinds.

## 17. AI and cloud spend (S8.8.6, ADR-0047)

A view inside the vendor drivers: what the company spends each month on AI and cloud vendors. It changes no number: the spend stays in Gross Burn and every burn. Treating it as cost of revenue is ADR-0044's job, after V1.

- A vendor is in the group when its name, lower-cased with every character that isn't a letter or a digit read as a space, contains one of these as whole words (Arnav, 30 Nov 2026: "The five plus common ones"):
  - **AI:** openai, anthropic, mistral, cohere, hugging face, replicate, perplexity, elevenlabs;
  - **cloud:** aws, amazon web services, google cloud, gcp, azure, vercel, cloudflare, supabase, digitalocean, heroku, netlify, cloudstack, hosting (Arnav, 6 Dec 2026: "Cloudstack Hosting should count").

  A name that matches both is AI ("Azure OpenAI").

- For each complete month: each group vendor's COGS and Expense figure (the same figure as `expense_by_vendor`), saved as `ai_spend:<vendor>` or `cloud_spend:<vendor>` when it isn't zero, and the month's total of both groups, `ai_cloud_spend_total` (zero when there is none).

## 18. The track record (S8.8.1)

How often the Base forecast's cash calls came true (Arnav, 30 Nov 2026: "Real cash 3 months on"). The method in plain English is [track-record.md](track-record.md).

- **A call** is made at the end of each complete month `m` whose month `m + 3` is also complete. It is the Base forecast (section 11) worked out as of the last day of `m`: the complete months up to `m`, and Available Cash = cash at the end of `m`. Its **projected cash** is that forecast's ending cash in its third month, `m + 3`. A month whose cash at the end of `m` or of `m + 3` is unknown makes no call. A month with fewer than 6 complete months up to and including it makes no call either: there was no forecast then (section 11, ADR-0101).
- **What happened** is the cash at the end of `m + 3` (section 2).
- **A hit** when |projected − actual| × 10 ≤ |actual|: within 10%, worked exactly, and exactly 10% is a hit. When the actual cash is zero, only an exact call is a hit.
- Saved per call, in month `m`: `track_record_projected_cash`, `track_record_actual_cash` and `track_record_hit`; on the as-of date, how many calls and how many hits (`track_record_calls`, `track_record_hits`): "Cash calls within 10%: hits of calls".
- The 24 months loaded at onboarding hold every answer already, so the track record shows from the first run.

## 19. Hires in Custom (S8.8.7, L19)

Custom (section 11, "Custom (trial run)") takes **hire lines**: how many people, the monthly cost of each (cents) and the start month.

- In each forecast month, the hire cost is people × cost each, added up over the lines whose start month is that month or earlier. It is added to the month's net burn **on top of** O(k): the growth rates and caps never scale it, and O(k) grows as before.
- A start month before the first forecast month counts from month 1 (Arnav, 30 Nov 2026: "Count it from next month"), so runway can only get shorter. The line is marked, so a screen can say the cost may already be in the books.
- A start month after month 24 changes nothing, and is marked too.
- In the month already under way, the hire cost is part of the net burn that is cut to the days left.
- Custom starts from Base's two rates unless other rates are given. Base, Best and Worst never see a hire line.

## 20. Honest states and evidence (S8.8.2, S8.8.3)

Worked out when a saved number is read (the read API, `@stratiq/db/engine-runs`). They change no number.

- **One status per number:**
  - **not enough history:** the number is unavailable because the run has too few months (the churn rates of the first month, a growth window longer than the history, current runway with no complete month);
  - **open month:** an actual number (not a forecast) in the month under way, which can still change;
  - **estimated:** a forecast number when the run has fewer than 6 complete months, or when its month (for a whole scenario: any of its months) used a capped growth rate;
  - **final** otherwise.

  A forecast number also carries its confidence (months 1–12 standard, 13–24 lower; every month lower under 6 months of history). Every number carries how old its data is: the run's as-of date, and stale when the last successful sync finished more than 48 hours before it is read (ADR-0042; Arnav, 30 Nov 2026: "From the last sync").

- **Evidence counts:** the distinct cleaned rows behind a number, following its parent numbers down to their rows (the drill-down, S8.7.2): how many are QuickBooks rows, how many are Stripe rows, and how many Stripe invoices they belong to (an invoice line counts as its invoice). The same counts over every number of the run give the Home trust line.

## 21. Named facts: money in by customer, cash by bank account (5 Dec 2026)

Views inside sections 2 and 4, filed by the row's ID with its name shown, so the AI CFO can answer a question that names a customer or a bank account ("give me details of Bayview") from saved figures. They change no number.

- **Cash by bank account.** For each bank account in section 2: its balance on the last day of each complete month (`cash_month_end_by_account:<account ID>`) and on the as-of date (`available_cash_by_account:<account ID>`), labelled with the account's name. The balance is the running balance of the account's last line on or before the day. An account with no line yet gets no row (unknown, never zero). They add up exactly to `cash_month_end` and `available_cash`.
- **Money in by customer.** Each complete month's Cash Revenue (section 4) is split by who paid it: a transaction that touches the bank and whose operating lines net to money in is filed under the QuickBooks customer it names (`cash_revenue_by_customer:<customer ID>`, labelled with the customer's name). When it names several customers, the lowest customer ID (shorter IDs first) takes it. Money in that names no customer (a Stripe payout, a vendor refund, bank interest, an unnamed deposit) is filed under `cash_revenue_by_customer:none`, labelled "no customer". A name on the vendor list is a vendor, never a customer. Zero rows are not saved. The customers add up exactly to `cash_revenue` each month.
- **The yearly total.** On the as-of date, each customer's money in over the latest 12 complete months, or every complete month when there are fewer (`cash_revenue_by_customer_12m:<customer ID or none>`), and how many months that is (`cash_revenue_12m_months`). They add up exactly to Cash Revenue over those months.
- USD only, deleted rows left out, setup entries count as nothing: the same rows as sections 2 and 4.

## 22. The Visual Lab, when to raise, and customers to break even (9 Dec 2026)

Worked out by the engine (`visual-lab.ts`) from a saved run's rows when the page is drawn, like section 5's comparison with any month. Nothing is saved and no number changes, so the rules version stays. Since 10 Dec 2026 the charts sit on their own pages, not a Visual Lab: customer layers on Revenue, the burn multiple and the race on Health Check, the burn clock on Spending, the runway map on the Decision Lab. A thousand futures isn't shown for now; its rule stays.

- **A thousand futures.** 1,000 forecasts. Each forecast month takes one past complete month at random and uses that month's change in Income and in Gross Burn (both from the same month; a change from zero or below is left out), through section 11's own roll-forward, caps and "out of cash" rule. The random order is fixed, so the same books always give the same thousand. Shown: ending cash at the 10th, 25th, 50th, 75th and 90th percentile of each month (so 8 in 10 futures, and half of them), how many run out in each month, and how many last all 24. Base uses the plain average of the same changes, uncapped until it is used; here each month is capped on its own, so one unusual month weighs less and the two can differ. None under 6 complete months, with no cash, or with fewer than 2 changes.
- **The runway map.** Section 11's Custom line at every whole percent of monthly growth, 0–20% in revenue and 0–16% in cost: the months until cash runs out, or that it lasts all 24. "You" is Base's two rates. "Would need to grow" is the least whole percent of revenue growth, with cost at Base's rate, that lasts all 24; none when 20% isn't enough.
- **The race to break-even.** Revenue cover = Cash Revenue ÷ Cash Burn, for each past month and each forecast month of each case. The extra cash to last all 24 months = how far below zero Base's lowest projected balance is.
- **The burn multiple.** Net Cash Burn over the months ÷ (the rise in MRR over them × 12), in hundredths. The rise is net: customers who leave or pay less take away from it. The headline is the 6 latest complete months. No multiple when no cash was burned, or MRR didn't rise. Under 1 very good, under 2 good, under 3 watch it, 3 and over too hot.
- **The burn clock (an estimate, and labelled one).** The last complete month's Gross Burn spread evenly over its days; the 4 biggest vendors as parts of one day, and everything else. "Left the bank since midnight" = its Net Cash Burn ÷ the month's seconds × the seconds since midnight on the reader's clock, rounded down; nothing when no cash was burned.
- **Customer layers.** Each customer's MRR filed under the first complete month they paid in. A customer who leaves thins their layer, and keeps it if they return. The layers add up to MRR every month.
- **When to start raising.** Six months before a case runs out of cash (a round usually takes three to six). "Now" when that month is here or past. No rush when the case lasts all 24 months.
- **Customers to break even.** The last complete month's Net Cash Burn ÷ the average MRR per active customer, rounded up. None when no cash was burned.

Tests: `visual-lab.test.ts` (hand-worked, and every square of the map against the Custom forecast).
