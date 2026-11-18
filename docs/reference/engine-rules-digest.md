# Engine rules digest

Back to the [reference index](README.md).

Every calculation rule found in the owner's questionnaire answers (12 Nov 2026) and the Metric Source Map (13 Nov 2026), gathered for engineers. Each rule names its source. This page is a digest of reference material: the per-metric pages in `docs/engine/` are where the built rules live, and the [master plan](../plan/README.md) wins over everything here.

## 0. How to read this page

**Source codes**

| Code | Means | Where |
|---|---|---|
| **OQ1–OQ23** | The owner's answer to questionnaire question 1–23 | [owner-answers-2026-11-12.md](owner-answers-2026-11-12.md) |
| **OQ-HK** | The owner's response to the housekeeping list | Same file, near the end |
| **Map V1 "name"** | A row of the map's V1 Metrics sheet | [v1-metrics.md](metric-source-map/v1-metrics.md) |
| **Map FL "name"** | A row of the Forecast and Later sheet | [forecast-and-later.md](metric-source-map/forecast-and-later.md) |
| **Map Q1–Q6, R1–R4** | QuickBooks and Stripe inputs on the Live Inputs sheet (not questionnaire questions) | [live-inputs.md](metric-source-map/live-inputs.md) |
| **Map D1–D9** | The map's open decisions | [decisions.md](metric-source-map/decisions.md) |
| **Map WC** | The Worked Checks sheet | [worked-checks.md](metric-source-map/worked-checks.md) |
| **OR1–OR19** | The owner's older rules | [owner-rules.md](owner-rules.md) |
| **L13, L14, DEC-20** | Locked and open decisions in the master plan | `docs/plan/README.md` section 8 |

**Order of authority:** the plan (L13, L14) → the questionnaire answers → the map. **Where the map and the questionnaire differ, the questionnaire wins (L13).** Those places are marked **Differs** below, with both versions shown.

**Status words:** *Settled* = the questionnaire states it. *Map only* = only the map states it; follow it unless the plan says otherwise, and treat it as not yet approved if it is listed under DEC-20. *Open* = nobody has decided. *Unclear* = the sources can be read two ways; all of these are collected in section 20.

---

## 1. Which data may feed a number

| Rule | Source | Status |
|---|---|---|
| Keep two copies of everything that arrives: a raw copy exactly as received, and a cleaned canonical copy with source IDs, currency, dates, cash vs accrual and links between records. The engine, the chat and memory read the canonical copy | OQ1 | Settled |
| Invoices, bills and payments are fetched and stored from day one, "but no number is allowed to use them until I approve it" | OQ1 | Settled |
| The gate is the metric source map: one row per metric saying which stored data it may use, the exact field, the edge cases and a test the number must pass | OQ1 | Settled |
| The one approved widening so far: MRR reads Stripe invoice lines linked to a subscription | OQ2 | Settled |
| QuickBooks to fetch: chart of accounts, transaction ledger lines, P&L and Balance Sheet reports, invoices, bills, payments, customers, vendors, journal entries, transfers, the "what changed" feed. Stripe to fetch: customers, subscriptions, invoices, charges, refunds, balance transactions, payouts, products and prices, disputes | OQ1 | Settled as a starting list, to be tested in the sandbox |
| A Stripe-only company gets MRR, ARR and churn and nothing else | OR14 | Older rule, not restated |

## 2. QuickBooks ledger approach

| Rule | Source | Status |
|---|---|---|
| Transaction lines from QuickBooks' live ledger report drive the numbers. The P&L report double-checks them and never blocks the founder | OQ5, OR13 | Settled |
| The "what changed" feed tells us which periods to pull again, so edits and deletions are caught. The nightly run also does the full re-check | OQ5, OQ16 | Settled |
| Condition before building: a sandbox test must show the live report reproduces today's uploaded export (running balances, full history, same totals). If not, go back to the owner | OQ5 | Settled; the test is spike work in S0 |
| Individual records (invoices, bills and so on) are stored but do not drive the V1 ledger numbers | OQ5 | Settled |
| The ledger report to test is `GeneralLedger`, compared with Transaction Detail by Account. Report rows may lack stable unique IDs: "prefer validated identifiers or replace a reconciled report window rather than append rows blindly" | Map Q3 | Map only |
| Check opening + movements = closing for each account | Map Q3 | Map only |
| Do not sum P&L summary rows with their children; store period, basis, currency, value, source row and report run | Map Q1 | Map only |
| A transaction's category comes from the account section it sits in, never from the description or the Split column (one exception: spotting "Opening Balance" setup entries) | OR6 | Older rule, not restated |
| A blank "Split" is a multi-line transaction, not a one-sided transfer | OQ-HK | Settled |
| Add a data check that each account's amounts add up to its total | OQ-HK | Settled |
| **Open (Map D9, API equivalence):** "For the same company/date/basis/currency, match P&L totals, cash account balances and transaction classifications. Add Q5 only for demonstrated gaps." This is the same gate as the OQ5 sandbox test | Map D9 | Open until the sandbox test passes |

## 3. Cash

| Rule | Source | Status |
|---|---|---|
| **Available Cash** = the last running balance of each bank account from the ledger report, added up | OQ5 | Settled |
| Cash means bank and cash accounts only. Credit cards and loans are never cash | OR2; Map V1 "Available cash — book balance" | Settled |
| Sum the latest closing balances of approved cash accounts at a common as-of date. Real zero or negative balances are possible. Show the as-of date | Map V1 "Available cash — book balance" | Map only |
| **Historical cash balance** = for each month-end, the sum of closing balances across included accounts. Carry forward a valid balance through a covered month with no activity; never fill a missing balance with zero | Map V1 "Historical cash balance" | Map only |
| The founder may confirm which accounts are bank accounts. It corrects the data, changes Available Cash, and is logged with a reason. "A bank account to confirm" is a Medium item | OQ12, OQ6 | Settled |
| No cash floor in V1 | OQ12 | Settled |
| Unpaid invoices are never counted as cash | OR12 | Older rule; consistent with OQ1 |
| Opening + net movement = closing (for example 240,000 + (−40,000) = 200,000). A financing receipt raises cash and leaves operating burn unchanged | Map WC "Cash balance bridge", "Financing receipt example" | Map only |
| **Open (Map D4):** the cash anchor date, the runway-days convention and the stale threshold; validating real negatives, as-of dates and missing versus zero periods | Map D4 | Open (DEC-20) |

## 4. The four burns (owner's Q7)

One name, one meaning, "everywhere: in the specs, on the screens and in the chat". Nothing may be labelled plain "Net Burn" (OQ-HK). The definitions are locked and a founder cannot change them (OQ12).

| Name | Exact definition (OQ7) | Basis |
|---|---|---|
| **Gross Burn** | "P&L Cost of Goods Sold plus Expenses (accrual, operating only). Other Expenses is excluded." | Accrual, from the P&L |
| **Cash Burn** | "All money that left the bank accounts, including loan principal, interest and owner distributions. Credit card payments and transfers between the company's own accounts are excluded, because the purchase is already counted and own-account transfers net to zero." | Cash, from bank-account ledger lines |
| **Cash Revenue** (needed for the fourth) | "Money in, excluding transfers and financing inflows." | Cash |
| **Operating Net Burn** (the dashboard card) | "Operating cash outflows minus operating cash inflows, with all financing left out." | Cash, operating only |
| **Net Cash Burn** (what runway uses) | "Cash Burn minus Cash Revenue. Runway uses everything that leaves the bank, because cash runs out whatever the money was spent on." | Cash, everything |

Further rules:

- Interest is in Cash Burn and Net Cash Burn, not in Operating Net Burn (OQ7).
- Operating Net Burn leaves out internal transfers, investor money, loans, interest, owner payouts and payments into a credit-card account (OR3; consistent with "all financing left out").
- Positive Operating Net Burn means cash is consumed (Map WC: 80,000 − 50,000 = 30,000). Months where more came in than went out keep their real, negative figure and are never rounded to zero (OR5).
- Gross Burn worked check: COGS 30,000 + operating expenses 45,000 = 75,000 (Map WC). Do not add parent and child account totals (Map V1 "Gross burn — accrual").
- When bank-only companies are supported later, the cash-based version gets its own name such as "Operating Cash Outflows", never "Gross Burn" (OQ7).
- Operating cash inflows = sum of positive operating cash postings; outflows = sum of the absolute value of negative operating cash postings. Exclude transfers, funding, setup entries and unresolved records; keep refunds identifiable; keep line splits (Map V1 "Operating cash inflows", "Operating cash outflows").

**Differs: map against questionnaire**

| Topic | Map says | Questionnaire says (wins) |
|---|---|---|
| Cash Burn | Two definitions side by side: "S02: sum qualifying cash outflows including principal, interest and owner distributions, excluding internal transfers and card settlements per policy. S06: operating outflows only." Decision D1/D2 open | The S02 reading. All money out, financing payments included; card payments and own-account transfers excluded (OQ7) |
| Net Cash Burn | "S02: gross qualifying cash outflows − qualifying cash receipts. S06: excludes financing activity from both sides." D1/D2 open | Cash Burn − Cash Revenue. Financing *payments* are in; financing *inflows* are out (OQ7) |
| Name | "Net cash burn — runway basis", "Six-month average runway burn" | **Net Cash Burn** (the owner dropped "Runway" from the name) |
| Other Expenses | D3: exclude by default, yet one spec allows reclassification | Excluded, with no exception (OQ7). Closes D3 |
| Card settlements | D2: one spec excludes them, another makes exclusion conditional on the purchases being present | Excluded, "because the purchase is already counted" (OQ7). See Unclear item U1 |
| Operating burn window | "Net operating burn — 30 days": trailing 30-day window | No window stated. The 30-day window is a map-only item still open (DEC-20). See U2 |

## 5. Revenue

| Rule | Source | Status |
|---|---|---|
| **Monthly gross revenue** = QuickBooks P&L Total Income for the month, accrual basis | Map V1 "Monthly gross revenue" | Map only |
| **Cash Revenue** = money in, excluding transfers and financing inflows | OQ7 | Settled |
| Do not add Stripe charges and the same payout deposit as separate receipts | Map V1 "Cash revenue" | Map only |
| The map asks to "confirm treatment of noncustomer nonfinancing inflows" (D1). OQ7 does not exclude them, so by its wording they count (for example bank interest received) | Map D1 vs OQ7 | Unclear, U3 |

## 6. MRR

**The rule (OQ2, settled):** "MRR is calculated from the amounts actually invoiced for each subscription period, not from the subscription's current price."

1. Source: Stripe invoice lines linked to a subscription.
2. **Net of discounts.** "MRR is what the customer is billed for the recurring plan after discounts."
3. **Recurring items only.** Tax and one-time charges (such as setup fees) are not part of MRR.
4. **Annual plans are divided by 12.** "An annual invoice of $14,400 counts as $1,200 a month for the 12 months it covers."
5. **Refunds and failed payments do not change MRR.** "They are cash events, not changes to the plan."
6. Test: Northstar's expected series must match in every month ($K, Aug 2025 – Jul 2026): 2.7, 5.7, 7.5, 8.4, 11.9, 13.7, 15.2, 17.0, 18.7, 19.6, 19.1, 17.3. It includes Atlas +$600 in February and Delta −$500 in June.

**Differs**

| | Map V1 "MRR" (D5 open) | Questionnaire (wins) |
|---|---|---|
| Basis | "Sum active recurring subscription items at period end. Monthly = amount × quantity; annual = amount × quantity ÷ 12." Invoice lines (R2) only "where snapshot history is incomplete" | Invoice lines for each subscription period, always (OQ2) |
| Discounts | "Confirm discounts" (open) | Net of discounts (OQ2) |

Carried over from the map and not contradicted: do not rebuild MRR from an invoice's Total or from payment amounts by customer alone; link lines to subscription and item IDs; page through line lists (Map R2). Keep currency separate (Map R1). Tiered and usage prices: "surface coverage gaps instead of approximating" (Map R1).

**Open (Map D5, Stripe MRR and churn policy):** "Approve statuses, cancellation timing, discounts, recurring usage/tiered support, currency and interval behavior. Fix Northstar $500 refund issue for payout tests." Of these, discounts are settled by OQ2, currency by OQ17 (USD only) and the refund by OQ18. Still open: which subscription statuses count, cancellation timing, usage and tiered prices, interval counts, trials and proration (DEC-20). See U4 for the month-assignment question.

## 7. ARR, churn and concentration

The questionnaire does not redefine these, so the map rows stand. All depend on MRR as defined in section 6.

| Metric | Rule | Source |
|---|---|---|
| **ARR** | 12 × MRR, same date and currency. Withhold when MRR is unavailable. Check: 1,000 × 12 = 12,000 | Map V1 "ARR"; Map WC |
| **Churned MRR** | Sum of the prior month-end MRR of customers who have no remaining active subscription because theirs ended | Map V1 "Churned MRR" |
| Churn timing | Churn lands in the month after the end date: Cobalt's 31 March end appears in April. "Confirm cutoff/timezone" | Map V1 "Churned MRR"; D5 open |
| **MRR churn rate** | Churned MRR ÷ prior month-end MRR. Contraction is not churn. Zero opening MRR means unavailable; never divide by zero | Map V1 "MRR churn rate" |
| **Customer churn rate** | Lost customers ÷ opening active customers. Count distinct customers. A customer with one remaining qualifying subscription is not churned | Map V1 "Customer churn rate" |
| **Expansion MRR** | Sum of positive MRR changes among customers active in both periods | Map V1 "Expansion / contraction MRR" |
| **Contraction MRR** | Absolute sum of negative MRR changes among customers active in both periods. Checks: Atlas +$600, Delta −$500 | Same row |
| **Top customer concentration** | Largest customer's MRR ÷ total MRR. Group subscriptions by customer. Withhold for zero total or unresolved currencies | Map V1 "Top customer concentration" |
| **Top-five concentration** | Sum of the five largest customers' MRR ÷ total MRR. With fewer than five customers, include all | Map V1 "Top-five concentration" |

The MRR bridge must hold each month: previous + new + expansion − contraction − churned = active (Northstar answer key, via Track 2).

## 8. Recurring expense and uncategorised transactions

| Rule | Source | Status |
|---|---|---|
| **Recurring expense** = expenses on leaf accounts with non-zero activity in at least 3 of the last 6 complete months; sum those accounts' amounts for the reported month. Exclude roll-ups. Withhold if coverage is incomplete | Map V1 "Recurring expense — accrual"; OR10 | Locked (OQ12) |
| **Uncategorised notice** = transactions in Uncategorized Income, Uncategorized Expense or Ask My Accountant ÷ eligible transaction count; flag above 10%. A blank Split alone does not qualify | Map V1 "Uncategorized transaction notice" | Map only |
| Uncategorised transactions are always included in totals and never assigned a category; the 10% is by count | OR7 | Older rule |
| It is a Low item: "uncategorized transactions over 10%" | OQ6 | Settled |

## 9. Six-month average and Current Runway

| Rule | Source | Status |
|---|---|---|
| **Current Runway** = Available Cash ÷ the 6-month average Net Cash Burn. Shown next to the headline as a reference, clearly labelled | OQ3 | Settled |
| The 6-month window and "full calendar months only" are locked | OQ12 | Settled |
| Average = the sum of monthly Net Cash Burn for the 6 latest fully covered, completed calendar months ÷ 6, a simple equal average | Map V1 "Six-month average runway burn"; OR1 | Settled |
| The current month never enters the average. A covered month with no activity counts as zero. A month with missing or partial data does not qualify ("unknown", never $0). The month a bank account opens is partial | OR4; same map row | Settled |
| Only calculate when the average is above zero. If it is zero or negative, show a cash-flow-positive or "not depleting" status with approved wording | Map V1 "Current runway" | Map only; wording open |
| Worked checks: 240,000 ÷ 40,000 = 6 months; 240,000 ÷ 30,000 = 8 months | Map WC | — |

**Differs: fewer than 6 complete months**

| Source | Rule |
|---|---|
| OR1 and Map V1 "Current runway" | Withhold runway for inadequate history |
| OQ3 | Does not say what the headline shows with a short history |
| **Plan L14 (wins)** | Runway is shown with fewer than 6 months of history, with a lower-confidence warning |

The formula for short history (what to divide by, and what growth rate to use when the map's "require ≥6 complete months" cannot be met) is **open** (DEC-20).

## 10. Projected Cash Runway (the headline)

| Rule | Source | Status |
|---|---|---|
| "Projected Cash Runway is the headline number. It is the month in which the projected cash balance first reaches zero, using the projection in Section 4 of the Cash-Flow spec." | OQ3 | Settled |
| If the two runways differ, "that is a useful signal". Both are labelled clearly | OQ3 | Settled |
| If cash does not run out within 24 months, show "more than 24 months" and the lowest projected balance, "not an invented date" | OQ8 | Settled |
| Show a range, not one point: a base case, an optimistic case and a pessimistic case (these are Base, Best and Worst in section 12) | OQ3, OQ13 | Settled |
| **Cash-flow-positive month** = the first forecast month where projected net burn is below zero. Show any earlier cash shortfall separately | Map FL "Cash-flow-positive month" | Map only |

**Differs**

| | Map FL "Projected cash runway" (D6) | Questionnaire (wins) |
|---|---|---|
| Rule | Three variants: "S02: first month with ending cash ≤0"; a fractional depletion month; "first day strictly below floor" | The month projected cash first reaches zero (OQ3). No floor in V1 (OQ12). Closes D6 |

See U5 (zero exactly: "reaches zero" against "goes below zero") and U6 (temporary dip then recovery).

## 11. The forecast method

Monthly, up to 24 months (OQ8). The forecast length is locked (OQ12). Months 13 to 24 are labelled lower confidence (OQ8). No 13-week view in V1 (OQ8).

**Step 1 · Starting values.** "Start the projection from the average of the last 3 complete months, not only the latest month, so one unusual month (for example an annual plan paid at once) does not distort the base." (OQ3)

**Step 2 · Growth rates.** "The growth rate is the average month-over-month change from the P&L (Section 3 of the Cash-Flow spec)." (OQ9) In detail, from the map:

- Revenue growth = the average of (current − prior) ÷ prior across consecutive covered months of P&L accrual income. Skip pairs where prior is zero. (Map FL "Historical revenue growth")
- Burn growth = the same calculation on accrual Gross Burn. (Map FL "Historical gross burn growth")
- The map requires at least 6 complete months; L14 overrides this for short history, formula open.

**Step 3 · Caps.** (OQ9)

- Months 1 to 12 of the forecast: growth capped at 20% a month.
- Months 13 to 24: capped at 10% a month.
- The caps apply to revenue growth and burn growth, in both directions.
- "Any month where the raw rate exceeds the cap is flagged to the founder on screen, with the raw rate and the cap shown." A capped growth rate is also a Medium item (OQ6).
- For reference, a rate at the cap for all 24 months multiplies the figure about 28 times (1.2¹² × 1.1¹²).

**Step 4 · Roll forward, month by month.** (Map FL rows, the POC forecast, not contradicted by the questionnaire)

- Projected cash receipts = prior month's receipts × (1 + revenue growth).
- Projected cash outflows = prior month's outflows × (1 + burn growth).
- Projected net burn = projected outflows − projected receipts. Keep the sign.
- Projected ending cash = prior ending cash − projected net burn. The first month starts from Available Cash.

Receipts here are Cash Revenue and outflows are Cash Burn: the owner says Net Cash Burn in the runway "includes everything that leaves the bank, including loan payments, interest and owner distributions" (OQ3). The accrual growth rate is applied to a cash baseline on purpose (Map FL "Projected cash receipts").

**Differs**

| | Map | Questionnaire (wins) |
|---|---|---|
| Starting values | "Seed from latest complete cash month" | Average of the last 3 complete months (OQ3) |
| Cap | "Apply approved cap", "e.g. ±20% per month" | 20% for months 1–12, then 10% for months 13–24 (OQ9) |
| AI-generated rates | Not in the map; an old ruling (DL-075) allowed them | Replaced. "The AI explains numbers and never produces them" (OQ9) |

**Backtest before release.** "Run the formula as of 6 months ago and compare its projection with what actually happened." V1 does not go to design partners until it passes on the practice company, which therefore needs at least 24 months of history (OQ3). No pass threshold is given: U9.

See U7 (what the 3-month average is applied to), U8 (which window Base uses) and U10 (what "month" means in the cap flag).

## 12. Scenarios: Base, Best, Worst and Custom

Three fixed scenarios and one Custom scenario (OQ13).

| Scenario | How it is built | Rules |
|---|---|---|
| **Base** | "Calculated by the model from the company's own history (the Q9 method), refreshed after every sync." | A founder cannot edit it. The dashboard cards and the chat always show it |
| **Best** | "The most favorable growth rates from three windows (last 3 months, last 6 months, full history). That means the highest revenue growth and the lowest burn growth." | Same caps as Base |
| **Worst** | "The least favorable of the same three." That is, the lowest revenue growth and the highest burn growth | Same caps as Base |
| **Custom** | The founder changes the permitted inputs below and sees the cash projection update | Chart only; see below |

Reading the Best and Worst rule: work out the average month-over-month growth rate (section 11, step 2) three times, over the last 3 complete months, the last 6 and the full history, separately for revenue and for burn. Best takes the highest of the three revenue rates and the lowest of the three burn rates; Worst takes the opposite. The two picks may come from different windows. Then apply the caps. Starting values and the roll-forward are the same as Base.

**Custom scenario inputs (OQ12, OQ9)**

- Changeable, in Custom only: **revenue growth, expense growth, and the growth caps**. Every change needs a reason.
- Each save is a new version with the inputs, reason, author and date. Nothing is overwritten (OQ13).
- It appears only on the projected chart, labelled "Custom scenario, not your base forecast." (OQ13)
- It never changes the three fixed scenarios, any dashboard card, the Action required list, the alerts, or any chat answer about current numbers (OQ13; scope table).
- The chat may explain a Custom scenario when asked and must label the answer "Custom scenario" (OQ13).
- Custom runs are labelled custom and can never feed the dashboard cards (OQ14).
- "Save to base forecast" is dropped from V1 (OQ13).

**Locked and shown as locked (OQ12):** the 6-month window, full calendar months only, the four burn definitions, Gross Burn, recurring expense and the forecast length. "Every calculation records which version of these rules produced it, and every change is logged."

**Differs**

| | Map FL "Scenario impact" | Questionnaire (wins) |
|---|---|---|
| Inputs | Core forecast; assumptions "such as hiring date/cost or growth" | Growth and caps only. Planned changes such as a hire or a one-off purchase are the first addition after V1 (OQ12) |

The map's delta rule still holds for comparing scenarios: scenario minus Base for burn, revenue, ending cash and runway, on the same actuals and date; withhold the runway delta if either value is unavailable.

## 13. Confidence labels

| Rule | Source | Status |
|---|---|---|
| The projection carries a confidence label saying: how many months of history were used, whether the growth rate was capped, and whether financing is in the baseline | OQ3 | Settled |
| Months 13 to 24 of the forecast are labelled lower confidence | OQ8 | Settled |
| With fewer than 6 months of history, runway carries a lower-confidence warning | L14 | Plan |
| The map's "Forecast confidence" (share of modelled cash flow by evidence tier over 30, 90 and 180 days) belongs to the later daily forecast, not V1 | Map FL "Forecast confidence" | Not V1 |

See U11 (what "financing is in the baseline" means).

## 14. Engine runs (the same numbers everywhere)

| Rule | Source |
|---|---|
| Save every engine run. Recalculate after each sync and after each saved Custom scenario. Every screen and the chat read the latest saved run | OQ14 |
| A run is a snapshot with an ID, a timestamp, the data version, the rules version and the assumptions that produced it. Runs are never overwritten | OQ14 |
| The chat cites the run its answer came from | OQ14 |
| Every output must trace back to its source data, the model and rules version, the metric definition and the calculation. "If a number cannot be traced, it does not ship" | OQ21 |

## 15. Duplicates

Two separate rules (OQ6).

| Kind | Rule | Source |
|---|---|---|
| **Sync duplicates** | The same record arriving twice from a sync is stored once, matched by its source ID | OQ6 |
| **Look-alikes in the books** | Counted and never removed. Each gets a "possible duplicate" notice. Definition: same vendor or customer, same amount, dates within the window, different record IDs. The notice is display only and changes no number | OQ6, OR8 |

**Differs: the window**

| Source | Window |
|---|---|
| OQ6 | 7 days by default |
| **Plan L14 (wins)** | 10 days |

Tests: Apple $8,200 (both banks, same day) and SaaS North $12,000 (7 May and 16 May, 9 days apart) are flagged and still counted. Cooley ($18,000 and $9,000) and Vantage ($5,400 and $3,150) are separate real bills; the amounts differ, so they are not flagged (OQ18). A 7-day window would miss SaaS North, which is why L14 widened it.

## 16. Action required checks and priorities

The list is its own screen, sorted by priority. Each item has a plain-English message, a High, Medium or Low tag, a link to the records involved, and a status: open, or dismissed with a reason that records who and why. "Severity is set by fixed rules, not by the AI." Dismissal reasons go into the Decisions history (OQ6, OQ11).

| Priority | Check | Source |
|---|---|---|
| **High** | A broken connection or stale data | OQ6 |
| **High** | A failed sync | OQ16 |
| **High** | A failed data check (for example an account's amounts not adding up to its total, OQ-HK; the tie-out checks in section 19 if adopted) | OQ6 |
| **Medium** | A possible duplicate (section 15) | OQ6 |
| **Medium** | A revenue mismatch over 10% (section 17) | OQ6, OQ10 |
| **Medium** | A capped growth rate (section 11) | OQ6, OQ9 |
| **Medium** | A bank account to confirm (section 3) | OQ6 |
| **Medium** | Non-USD records present (section 18) | OQ17 |
| **Low** | Uncategorised transactions over 10% (section 8) | OQ6 |
| **Low** | An "Opening Balance" setup entry | OQ6 |
| **Low** | Test-mode records ignored (section 18) | OQ6 |

**Daily email:** one email a day, after the nightly refresh, only for new High and Medium items. No repeats of items already emailed. Email only. Fixed rules, no AI (OQ6).

**Not in V1:** alerts about metric swings (for example burn up 25%), alert thresholds and scheduling, runway alerts, Risk Radar (OQ6).

A broken connection does not switch the source back to upload: keep the last synced data and show a "data may be out of date" notice (OQ4). No threshold for "stale" is given: U12.

## 17. Stripe against QuickBooks revenue check (owner's Q10)

| Rule | Source | Status |
|---|---|---|
| One warning if Stripe MRR and QuickBooks income differ by more than 10% | OQ10, OR11 | Settled |
| Variance = \|QuickBooks accrual revenue − Stripe MRR\| ÷ Stripe MRR, for completed months, same month and currency | Map V1 "Stripe MRR vs QBO revenue variance" | Map only, consistent |
| Warn strictly above 10%. At exactly 10% there is no warning. Checks: 18,000 against 20,000 = 10%, no warning; 17,500 against 20,000 = 12.5%, warn | Same row; Map WC | Map only, consistent |
| Zero MRR or inputs that cannot be compared: withhold the variance and show the reason. The check never runs without MRR and never uses cash revenue | Same row; OR11 | Settled |
| When a subscription has a yearly billing interval and the income shows up in one month, the warning names the cause. Suggested wording: "QuickBooks income differs from Stripe MRR by more than 10% this month. A likely cause is an annual plan recorded as income in one month. Check whether annual plans are recognized over the service period." | OQ10 | Settled |
| It is a Medium item on the Action required list | OQ10 | Settled |
| Test: Northstar's $14,400 annual plan booked in September 2025 (income $18,900 against MRR $5,700) must fire the warning and name the cause. The booking is a known accounting error kept on purpose | OQ10, OQ18 | Settled |

See U13 ("warn once").

## 18. Currency, test mode, and refunds and failed payments

**Non-USD (OQ17)**

- V1 is USD only. Currency is stored on every record from the start.
- Non-USD records are stored with their currency, **left out of the calculations**, and flagged as a Medium item. "Numbers never change silently."
- No conversion. Multi-currency maths is not in V1.

**Test mode (OQ18, OQ-HK)**

- Store test or live mode, and paid or failed status, on every Stripe record.
- Live companies ignore test-mode records; that produces a Low item, "test-mode records ignored".
- A company-level "test company" setting includes test-mode data. The practice company is marked as a test company (OQ19).

**Refunds and failed payments**

- Neither changes MRR (OQ2).
- A failed payment is not an expense and not cash out: Northstar's failed $3,500 vendor payment is a bug to remove, making expected cash −$225,816 (OQ18).
- Count a refund once. The $500 April refund must not leave cash twice (OQ18; Map V1 "Stripe collections / refunds / fees").
- A partially refunded charge still counts its gross collection once (Map R3).

## 19. Sync, source and the map-only metrics

**Sync and source rules that the engine depends on**

- First load: 24 months, or the full history if the company is younger. Then once every 24 hours, overnight, plus a "Refresh now" button. Show "Last synced at" on the dashboard and in the chat (OQ16).
- One active source per data type. Once a tool is connected, live data is the source (OQ4).

**Map-only metrics.** The questionnaire does not mention these. They are listed under DEC-20 as undecided, so do not ship them as approved numbers until each is decided.

| Metric | Map rule | Open point |
|---|---|---|
| **Estimated cash today** | Available cash − applicable monthly net burn × elapsed days ÷ 30.44. Show the source date and an "estimate" label | Which burn; what to do when burn is negative (D4) |
| **Cash-out date (current runway)** | Anchor date + runway converted to days. Suppress when runway is unavailable | Anchor (report date or today) and rounding (D4) |
| **Net operating burn, 30 days** | Operating outflows − operating inflows over the trailing 30 days | Window boundaries; anchor date; whether the card is monthly instead (U2) |
| **Operating net cash flow, 30 days** | The same movements with the sign reversed (positive = cash generated) | Sign convention |
| **Actual cash movement** | Sum of signed cash-account postings; compare with closing − opening cash. Transfers between included accounts net to zero | Supporting check only |
| **Expense or revenue drivers** (chat drill-down) | Current − prior amount by account; sum within the approved category; rank the changes; trace the largest to postings. Check: S&M 34,000 − 20,000 = 14,000, found as a $10,000 event plus $4,000 of extra ads | Depends on D8 |
| **Stripe collections, refunds, fees** | Sum by flow type and date basis. Net = gross − refunds − fees. Keep gross and net, and payment and payout dates, separate. Check: 10,000 − 500 = 9,500 | Date basis |
| **Stripe payout reconciliation** | Sum the payout's balance-transaction net amounts and compare with the payout and the matched bank deposit | Marked "Control / later" |
| **P&L vs transaction detail tie-out** | Compare like-for-like report totals with posted account totals; store the variance | Tolerance |
| **Balance Sheet cash tie-out** | Compare the summed cash accounts with the Balance Sheet on the same date and currency; report the difference | Tolerance |

**The four open map decisions, quoted**

| ID | Decision | Proposed resolution in the map | Owner |
|---|---|---|---|
| **D4** | Dates, balances and sufficiency | "Approve cash anchor, runway days convention and stale threshold. Validate real negatives, as-of dates and missing versus zero periods." | Founder + engineer |
| **D5** | Stripe MRR and churn policy | "Approve statuses, cancellation timing, discounts, recurring usage/tiered support, currency and interval behavior. Fix Northstar $500 refund issue for payout tests." | Founder + engineer |
| **D8** | Account mapping | "Preserve QBO groups and allow approved mappings. Show unallocated spend where data is insufficient." Each company's chart differs; R&D, S&M and G&A may be parent accounts, classes, or absent | Founder + engineer |
| **D9** | API equivalence | "For the same company/date/basis/currency, match P&L totals, cash account balances and transaction classifications. Add Q5 only for demonstrated gaps." | Engineer |

The other five are closed by L13: D1 and D3 by OQ7; D2's card treatment by OQ7; D6 by OQ3; D7 (CTO review) replaced by the sandbox test, since the owner skipped the CTO's review for V1 (OQ5, OQ14).

## 20. Unclear or contradictory points

Each needs a decision before the metric it touches is built.

| # | Point | Detail |
|---|---|---|
| U1 | **Card settlements with no purchase detail** | OQ7 excludes credit-card payments from Cash Burn "because the purchase is already counted". That holds only when the purchases are in the books. Northstar's Brex settlements ($40,472.73) are booked straight to an expense account with no card purchases, and the Source of Truth report says such settlements "still count". The map's D2 asked for exactly these two examples |
| U2 | **Operating Net Burn period** | OQ7 gives no period. The map makes the card a trailing 30-day figure. The 6-month average and the forecast are in calendar months |
| U3 | **Non-customer money in** | OQ7's Cash Revenue excludes only transfers and financing, so interest received and refunds from vendors would count as revenue. The map (D1) wanted this confirmed |
| U4 | **Which month an invoice line belongs to** | OQ2 says "for each subscription period"; the map says "at period end". A line whose service period runs from the 15th to the 14th could count at the month-end it covers or in the month it was invoiced. Northstar's series is the test, and its churn rule (ends 31 March, appears in April) suggests month-end snapshots |
| U5 | **Zero exactly** | OQ3: projected cash "first reaches zero" (≤ 0, as in the Cash-Flow spec). The repo's `CLAUDE.md` says "the first month cash goes below zero" (< 0). Pick one |
| U6 | **A dip then a recovery** | If projected cash touches zero and later recovers, is the first month still the answer? The map (D6) raised it; nobody answered |
| U7 | **What the 3-month average applies to** | OQ3 says to "start the projection from the average of the last 3 complete months". Read here as the starting monthly receipts and outflows. The cash balance itself starts from Available Cash, not an average |
| U8 | **Which window Base uses** | OQ13 says Base uses "the Q9 method", and OQ9 names no window. Best and Worst use 3 months, 6 months and full history. If Base uses full history, Base equals one of the three candidates |
| U9 | **Backtest pass mark** | OQ3 requires a backtest but gives no tolerance |
| U10 | **The cap flag** | "Any month where the raw rate exceeds the cap is flagged." One historical average rate is compared with two caps, so a raw rate of 15% is fine for months 1–12 and capped for 13–24. Whether the flag is per forecast month or a single notice is not stated |
| U11 | **"Whether financing is in the baseline"** | Part of the confidence label (OQ3). Cash Revenue excludes financing inflows, yet Cash Burn includes loan payments, so a one-off loan repayment in the last 3 months is carried forward for 24 months |
| U12 | **Stale data** | "Stale data" is a High item (OQ6), with no threshold. The map's D4 also asks for one |
| U13 | **"Warn once"** | OR11 and OQ10 say one warning. Northstar trips the check four months running (Sep–Dec). Whether that is one item or one a month is not stated |
| U14 | **Short history** | L14 shows runway under 6 months. The divisor, the growth rate and the Best and Worst windows (a 6-month window cannot exist) all need a rule |
| U15 | **Growth when a prior month is zero or negative** | The map says skip zero priors. It does not say what to do with no eligible month pair, or with negative Gross Burn or income months |
| U16 | **Expense growth, by name** | OQ12 calls the Custom input "expense growth"; OQ9 calls it "burn growth"; the map bases it on accrual Gross Burn (COGS + Expenses) yet applies it to Cash Burn, which includes loan payments and owner distributions |
| U17 | **Projected cash below zero** | The map asks "whether to floor displayed balances". With "more than 24 months" the owner wants the lowest projected balance shown, which implies no floor |
| U18 | **A map row the plan does not cover** | The map's S07 source ("Metrics and Decision Logic") was never read by any track, so rules drawn from it (driver drill-down, burn volatility) are unverified |
