# The check catalogue: every "Action required" rule

Back to the [engine index](README.md) · the rules it reads: [rules.md](rules.md) · why our numbers may differ: [differences.md](differences.md)

Catalogue version: **`checks 2026.12.03-1`** (S13.1.5, written 30 Nov 2026; on 3 Dec 2026 the good-news triggers were set with Arnav and three messages were reworded while the rules were built, S13 chunk C). Every rule below starts at `v1`. Changing when a rule fires, or its priority, gives it a new version and the catalogue a new date. An item always records the rule version that raised it (S13.1.4).

## In one line

After every sync and every "Refresh now", fixed rules (no AI) look at the newest saved engine run and the connections, and raise an item on the founder's "Action required" list for each problem. Each item says what's wrong in plain English and how to fix it.

## The ground rules

1. **A check never changes a number.** It reads a saved engine run (and the sync status of each connection) and raises items. Flagged rows stay in every sum, as the engine's rules say (rules.md §8, §14). The founder fixes the cause in QuickBooks or Stripe; the next sync and run then close the item.
2. **Numbers in a message come from the saved run** the item was raised from, as the engine saved them (or, for the two connection rules, from the connection's saved sync status). A check works out nothing a founder sees, apart from comparing a saved figure with a threshold on this page.
3. **Three priorities.**
   - **High:** the numbers can't be trusted, or cash is gone. Top of the list; always in the morning email.
   - **Medium:** worth a look soon; may change what a number means. In the morning email.
   - **Low:** worth knowing. On the list only, never in the email.
4. **Good news** is its own kind, not a priority. At most one per morning email (S13.5.2).
5. **One problem, one open item** (S13.2.2). Each rule names its "same problem" key below. While an item with that key is open (or dismissed), the rule raises no second one. When the next run no longer finds the problem, the item closes itself as resolved, a dismissed one too (it keeps its reason). If the same problem comes back later, it is a new item (Arnav, 3 Dec 2026: "Close it, then a new one").
6. **The morning email** carries only High and Medium items that are new since the last email, never the same item twice (S13.3.1), plus at most one good-news item.
7. **Thresholds are exact.** "Over 50%" means strictly over, worked on whole numbers (share in basis points > 5,000), never on a rounded percentage (rules.md §1).

Placeholders in messages are in `{braces}`. Money is shown in dollars and cents, dates as the founder's own date format, months as "March 2027".

## The rules at a glance

| Rule                                                  | Priority  | Fires when                                                                 | In the email |
| ----------------------------------------------------- | --------- | -------------------------------------------------------------------------- | ------------ |
| [`connection_broken`](#connection_broken)             | High      | Stripe or QuickBooks is disconnected or its access was revoked             | Yes          |
| [`data_out_of_date`](#data_out_of_date)               | High      | A source's last sync failed, or it hasn't synced for 36 hours              | Yes          |
| [`data_check_failed`](#data_check_failed)             | High      | A roll-forward, P&L tie-out or cash tie-out check found a gap              | Yes          |
| [`engine_run_failed`](#engine_run_failed)             | High      | The newest engine run failed; the numbers shown are from the last good run | Yes          |
| [`out_of_cash_now`](#out_of_cash_now)                 | High      | Cash today is zero or below                                                | Yes          |
| [`possible_duplicate`](#possible_duplicate)           | Medium    | Two payments with the same party and amount, at most 10 days apart         | Yes          |
| [`possible_double_refund`](#possible_double_refund)   | Medium    | A Stripe refund that a bank payment of the same amount seems to repeat     | Yes          |
| [`revenue_gap`](#revenue_gap)                         | Medium    | Stripe and QuickBooks revenue differ by more than 10% in a finished month  | Yes          |
| [`growth_capped`](#growth_capped)                     | Medium    | The Base forecast holds a growth rate at its cap                           | Yes          |
| [`bank_account_to_confirm`](#bank_account_to_confirm) | Medium    | QuickBooks has an account that may or may not be a bank account            | Yes          |
| [`non_usd_left_out`](#non_usd_left_out)               | Medium    | Records not in US dollars were left out of the numbers                     | Yes          |
| [`customer_concentration`](#customer_concentration)   | Medium    | The top 3 customers bring in more than half of MRR                         | Yes          |
| [`runway_moved`](#runway_moved)                       | Medium    | Projected runway moved by a month or more since the night before           | Yes          |
| [`uncategorised_share`](#uncategorised_share)         | Low       | Over 10% of last month's transactions are uncategorised                    | No           |
| [`setup_entry`](#setup_entry)                         | Low       | The books contain an opening-balance setup entry                           | No           |
| [`test_mode_ignored`](#test_mode_ignored)             | Low       | Stripe test-mode records were left out (live companies only)               | No           |
| [`good_news`](#good_news)                             | Good news | A positive mover from the engine's good-news facts                         | At most one  |

## High

### `connection_broken`

|                   |                                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.1                                                                                                                    |
| **Reads**         | Each connection's status (S6.5, S7.6): "Disconnected", or access revoked or refused by Stripe or QuickBooks                |
| **Fires when**    | A connected source becomes disconnected, or its access stops working                                                       |
| **Same problem**  | One per source (`stripe`, `quickbooks`)                                                                                    |
| **Message**       | "{Source} isn't connected any more, so your numbers stop updating. They still show what we read on {last good sync date}." |
| **How to fix**    | Reconnect {source} on the Connections page.                                                                                |
| **View records**  | The Connections page                                                                                                       |
| **Closes itself** | When the source is connected again and a sync succeeds                                                                     |

### `data_out_of_date`

|                   |                                                                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.1                                                                                                                                               |
| **Reads**         | Each connection's sync status: the last sync's result and time ("May be out of date", S6.5.2)                                                         |
| **Fires when**    | The last sync of a source failed, or there has been no successful sync for 36 hours. Not raised while `connection_broken` is open for the same source |
| **Same problem**  | One per source                                                                                                                                        |
| **Message**       | "We couldn't update your {source} data since {last good sync}. Your numbers use what we read then."                                                   |
| **How to fix**    | Press "Refresh now" on the Connections page. If it fails again, reconnect {source}.                                                                   |
| **View records**  | The Connections page, with the last sync's plain-English result                                                                                       |
| **Closes itself** | When a sync of that source succeeds                                                                                                                   |

### `data_check_failed`

|                   |                                                                                                                                                                                                                                                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.1                                                                                                                                                                                                                                                                                                                           |
| **Reads**         | The run's data checks (rules.md §13): account roll-forward breaks, P&L tie-out gaps, cash tie-out gaps                                                                                                                                                                                                                            |
| **Fires when**    | Any check finds a gap. There is no tolerance: one cent is a gap                                                                                                                                                                                                                                                                   |
| **Same problem**  | Per check and place: roll-forward per account; P&L tie-out per month and line (Income, COGS, Expenses, Other income, Other expenses); cash tie-out per month                                                                                                                                                                      |
| **Message**       | Roll-forward: "The balances we read for {account} don't add up from one entry to the next (from {date}). Numbers that use this account may be off." · P&L: "Our {line} for {month} is {ours}; QuickBooks' own report says {theirs}." · Cash: "Our cash at the end of {month} is {ours}; QuickBooks' balance sheet says {theirs}." |
| **How to fix**    | Press "Refresh now" first: an entry edited in QuickBooks during a sync can cause this. If it stays, check the entries around {date} in QuickBooks, and tell us.                                                                                                                                                                   |
| **View records**  | The account's entries around the break, or the month's lines behind the figure                                                                                                                                                                                                                                                    |
| **Closes itself** | When a run finds no gap at that place                                                                                                                                                                                                                                                                                             |

### `engine_run_failed`

|                   |                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.1 (from S8.4.5)                                                                               |
| **Reads**         | The newest engine run: a failed run is saved with where it failed; the last good run stays "latest" |
| **Fires when**    | The newest run failed                                                                               |
| **Same problem**  | One per company                                                                                     |
| **Message**       | "We couldn't work out today's numbers. You're seeing the numbers from {last good run date}."        |
| **How to fix**    | Nothing for you to do: the next sync tries again. To try now, press "Refresh now".                  |
| **View records**  | The failed run (when and where it failed) and the last good run                                     |
| **Closes itself** | When a run succeeds                                                                                 |

### `out_of_cash_now`

|                   |                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.1 (Arnav, 30 Nov 2026: "High"; from S8 chunk D's "Out of cash now")                                                                         |
| **Reads**         | The run's projected runway: "out of cash now" (rules.md §11), and Available Cash                                                                  |
| **Fires when**    | Cash today is zero or below                                                                                                                       |
| **Same problem**  | One per company                                                                                                                                   |
| **Message**       | "Your bank balance is {cash} on {date}: you're out of cash."                                                                                      |
| **How to fix**    | If that's wrong, a bank account may be missing or not marked as one: check your bank accounts in QuickBooks and confirm any account we ask about. |
| **View records**  | Cash today, by bank account                                                                                                                       |
| **Closes itself** | When cash today is above zero                                                                                                                     |

## Medium

### `possible_duplicate`

|                   |                                                                                                                                                                                                                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.2                                                                                                                                                                                                                                                                                                              |
| **Reads**         | The run's look-alike pairs (rules.md §8)                                                                                                                                                                                                                                                                             |
| **Fires when**    | The run has a look-alike pair: same party, same amount, different transactions, at most 10 days apart                                                                                                                                                                                                                |
| **Same problem**  | One per pair (the two transaction IDs)                                                                                                                                                                                                                                                                               |
| **Message**       | Money out: "Two payments to {party} of {amount}, {days} days apart ({date 1} and {date 2}). If one is a mistake, your spending is {amount} too high." · Money in: "Two payments from {party} of {amount}, {days} days apart ({date 1} and {date 2}). If one is a mistake, your cash coming in is {amount} too high." |
| **How to fix**    | Look at both in QuickBooks. If one is a duplicate, delete or void it there. If both are real, dismiss this with a reason.                                                                                                                                                                                            |
| **View records**  | The two transactions                                                                                                                                                                                                                                                                                                 |
| **Closes itself** | When the pair is no longer found (one was removed or changed)                                                                                                                                                                                                                                                        |

### `possible_double_refund`

|                   |                                                                                                                                                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.2 (Arnav, 30 Nov 2026: "Medium"; the check is rules.md §14, S8.5.2)                                                                                                                                                                                |
| **Reads**         | The run's double-refund pairs (rules.md §14)                                                                                                                                                                                                             |
| **Fires when**    | A succeeded Stripe refund is paired with a bank payment out of exactly its amount, at most 10 days away                                                                                                                                                  |
| **Same problem**  | One per refund (its Stripe refund ID)                                                                                                                                                                                                                    |
| **Message**       | "Stripe refunded {amount} on {refund date}, and {amount} also left {bank account} on {payment date}. Stripe already takes refunds out of your payouts, so this may be the same refund paid twice. If so, your cash is {amount} lower than it should be." |
| **How to fix**    | Check the bank payment in QuickBooks. If it repeats the refund, ask the customer for it back. If it's a different payment, dismiss this with a reason.                                                                                                   |
| **View records**  | The refund and the bank payment                                                                                                                                                                                                                          |
| **Closes itself** | When the pair is no longer found                                                                                                                                                                                                                         |

### `revenue_gap`

|                   |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.2 (from S8.6.2; Arnav, 30 Nov 2026: "Record it now, alert in S13")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Reads**         | The run's revenue check per finished month (rules.md §12): the gap, the warning and its reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Fires when**    | The latest finished month warns (the gap is strictly more than 10% of MRR). Older months' warnings stay in the drill-down and raise no item                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Same problem**  | One per month                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Message**       | "In {month}, QuickBooks shows {income} of revenue and Stripe shows {mrr} of MRR: {gap} apart." Then, by reason: annual plan: "An annual plan was invoiced that month. QuickBooks books the whole year at once; MRR spreads it over 12 months." · one-off charges: "One-off charges were invoiced that month. QuickBooks counts them as revenue; MRR leaves them out." · timing: "No annual plan or one-off charge explains it. Usually income was booked in a different month from the invoice, or some revenue doesn't come through Stripe." (the same reasons as [differences.md](differences.md)) |
| **How to fix**    | Annual plan or one-off charges: nothing is wrong; dismiss with that reason. Timing: check that month's income in QuickBooks against its invoices in Stripe.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **View records**  | The invoice lines behind the reason, and the month's income lines                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Closes itself** | When that month no longer warns, or when a newer finished month becomes the latest (that month's own check takes over)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### `growth_capped`

|                   |                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.2                                                                                                                                                                                                                                                                                                                          |
| **Reads**         | The run's Base forecast: per month, the raw rate, the cap, and whether it was capped (rules.md §11)                                                                                                                                                                                                                              |
| **Fires when**    | Base's revenue or cost rate is capped in any forecast month                                                                                                                                                                                                                                                                      |
| **Same problem**  | One per kind (revenue, cost)                                                                                                                                                                                                                                                                                                     |
| **Message**       | "Your {revenue/costs} {grew/fell} {raw rate} a month on average over {the last 12 months / your {n} months of history}. The forecast holds it at {cap} a month, the most we allow either way, so it stays realistic." (Base's rate averages the last 12 changes since ADR-0111; a run saved before it says "over your history".) |
| **How to fix**    | Nothing is broken. If one unusual month made growth look high, check it in QuickBooks; otherwise dismiss this.                                                                                                                                                                                                                   |
| **View records**  | The months behind the growth rate                                                                                                                                                                                                                                                                                                |
| **Closes itself** | When Base is no longer capped                                                                                                                                                                                                                                                                                                    |

### `bank_account_to_confirm`

|                   |                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.2                                                                                                               |
| **Reads**         | QuickBooks accounts marked `bank_needs_confirmation` (the bank-account notice, rules.md §2)                           |
| **Fires when**    | An account is waiting for the founder to confirm whether it's a bank account                                          |
| **Same problem**  | One per account                                                                                                       |
| **Message**       | "Is {account name} a bank account? We count only bank accounts as cash, so your answer changes your cash and runway." |
| **How to fix**    | Answer yes or no. It's the one correction you can make to your data (owner's Q12).                                    |
| **View records**  | The account and its latest entries                                                                                    |
| **Closes itself** | When the founder answers                                                                                              |

### `non_usd_left_out`

|                   |                                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.2                                                                                                                                                                                                                                                 |
| **Reads**         | The run's non-USD notice (rules.md §1, rule 7)                                                                                                                                                                                                          |
| **Fires when**    | The run left out at least one record not in US dollars                                                                                                                                                                                                  |
| **Same problem**  | One per company (the message gives the current count)                                                                                                                                                                                                   |
| **Message**       | "{lines} lines in QuickBooks and {invoices} Stripe invoices in {currencies} are left out of your numbers. StratiqAI works in US dollars only for now." (each part only when its count is above zero; the two saved counts are named apart, never added) |
| **How to fix**    | Nothing to do now. If they matter, record them in US dollars in QuickBooks or Stripe.                                                                                                                                                                   |
| **View records**  | The records left out                                                                                                                                                                                                                                    |
| **Closes itself** | When the run leaves none out                                                                                                                                                                                                                            |

### `customer_concentration`

|                   |                                                                                                                                                                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.5.3 (Arnav, 30 Nov 2026: "Top 3 bring in over half")                                                                                                                                                                                            |
| **Reads**         | The run's top-3 customer share of MRR (`top3_concentration`) in its newest MRR snapshot, and the three largest customers' names from `mrr_by_customer` (ties by ID, as the engine ranks). The engine saves the share from S13 chunk C (rules.md §6) |
| **Fires when**    | The top 3 customers' share of MRR is strictly above 50% (share in basis points > 5,000). Unavailable when MRR is zero (no item)                                                                                                                     |
| **Same problem**  | One per company                                                                                                                                                                                                                                     |
| **Message**       | "{customer 1}, {customer 2} and {customer 3} bring in {share} of your MRR. Losing one of them would hit hard."                                                                                                                                      |
| **How to fix**    | Nothing is broken; it's a risk to watch. Dismiss it with a reason if you know about it.                                                                                                                                                             |
| **View records**  | MRR by customer, largest first                                                                                                                                                                                                                      |
| **Closes itself** | When the share is 50% or below                                                                                                                                                                                                                      |

### `runway_moved`

|                   |                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.5.6 (built in Wave 5; Arnav, 20 Nov 2026: one runway item, L20)                                                           |
| **Reads**         | The run-to-run difference (S12.6.1): projected runway in the newest good run and in the one before it, and the biggest driver |
| **Fires when**    | Base's projected runway month moved by one month or more between two nightly runs, earlier or later                           |
| **Same problem**  | One per move (the month before and the month after): the same move never fires twice                                          |
| **Message**       | "Your money now lasts until {month after}, {n} months {earlier/later} than {month before}. The biggest reason: {driver}."     |
| **How to fix**    | Look at the change behind it. If it's a mistake in the books, fix it in QuickBooks; otherwise nothing to do.                  |
| **View records**  | The driver's lines, and the two runs side by side                                                                             |
| **Closes itself** | No: it reports a move that happened. It stays until dismissed, or until a newer move replaces it                              |

## Low (on the list only, never in the email)

### `uncategorised_share`

|                   |                                                                                                                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.3                                                                                                                                                                                             |
| **Reads**         | The run's uncategorised notice per finished month (rules.md §9)                                                                                                                                     |
| **Fires when**    | In the latest finished month, strictly more than 10% of transactions (by count) are uncategorised                                                                                                   |
| **Same problem**  | One per month                                                                                                                                                                                       |
| **Message**       | "{share} of the transactions in {month} are uncategorised in QuickBooks. They still count in your totals, but spending by category is less accurate." (the run saves the share, not the two counts) |
| **How to fix**    | Give them categories in QuickBooks.                                                                                                                                                                 |
| **View records**  | The uncategorised transactions                                                                                                                                                                      |
| **Closes itself** | When that month is 10% or below, or when a newer finished month becomes the latest                                                                                                                  |

### `setup_entry`

|                   |                                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.3                                                                                                                                      |
| **Reads**         | The run's opening-balance notice (rules.md §1, rule 10)                                                                                      |
| **Fires when**    | The books have at least one setup entry                                                                                                      |
| **Same problem**  | One per company                                                                                                                              |
| **Message**       | "Your books start with an opening-balance entry on {date}. It sets starting balances and counts as nothing else: not revenue, not spending." |
| **How to fix**    | Nothing to do. It's here so the number never surprises you.                                                                                  |
| **View records**  | The setup entries                                                                                                                            |
| **Closes itself** | When the books have none                                                                                                                     |

### `test_mode_ignored`

|                   |                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.1.3                                                                                                          |
| **Reads**         | The run's count of test-mode records left out (`test_mode_records`, rules.md §1, rule 9; saved from S13 chunk C) |
| **Fires when**    | A live company's Stripe data has test-mode records (a practice company counts them and never gets this item)     |
| **Same problem**  | One per company                                                                                                  |
| **Message**       | "{count} Stripe test-mode records are left out of your numbers."                                                 |
| **How to fix**    | Nothing to do.                                                                                                   |
| **View records**  | The test-mode records                                                                                            |
| **Closes itself** | When there are none                                                                                              |

## Good news

### `good_news`

|                   |                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**         | S13.5.2 (from S8.8.5's good-news facts)                                                                                                                                                                                                                                                                                                                                                                             |
| **Reads**         | The run's good-news facts: a segment growing, a cost falling, annual plans bringing cash forward                                                                                                                                                                                                                                                                                                                    |
| **Fires when**    | Set with Arnav on 3 Dec 2026. One item at most: the biggest dollar move among the run's good-news facts ("The biggest one"). A plan growing or a cost falling counts only when it moved by at least 10% against the month before ("Only 10% or more"; a plan new this month has no month before and counts); a year paid upfront always counts. Ties: plan growing, then cost falling, then annual cash, then by ID |
| **Same problem**  | One per fact and month                                                                                                                                                                                                                                                                                                                                                                                              |
| **Message**       | "{plan} grew {amount} of MRR in {month}." (or "has grown … so far in {month}" while the month is under way) · "Spending with {vendor} fell {amount} in {month}." · "{customer}'s annual plan brought {amount} of cash forward in {month}."                                                                                                                                                                          |
| **How to fix**    | Nothing: it's good news.                                                                                                                                                                                                                                                                                                                                                                                            |
| **View records**  | The lines behind the fact                                                                                                                                                                                                                                                                                                                                                                                           |
| **Closes itself** | At the next month's facts                                                                                                                                                                                                                                                                                                                                                                                           |

## What is not an item (and where it shows instead)

These are saved with every run and shown on screen, but raise no item. Making one an item needs Arnav's word and a new catalogue version.

- **Short history** (fewer than 6 finished months, rules.md §10 and §11): the lower-confidence label on runway and the forecast.
- **Our MRR against Stripe's own figure** (rules.md §12): every cent of the gap is explained per subscription, on the MRR drill-down ([differences.md](differences.md)).
- **Weekly or daily prices left out of MRR** (rules.md §5): a coverage note on the MRR drill-down.
- **Older months' revenue gaps and uncategorised shares:** only the latest finished month raises an item; earlier months stay in the drill-down.
- **Metric swings** and Risk Radar: not in V1 (S13's page).

## Choices made while writing this page

The plan and Arnav's answers set each rule's priority. These smaller choices were made writing the page, so Wave 2's build has something exact. Each can change with Arnav's word:

1. "Connection broken" and "data out of date" are two rules, one per source, and only one shows for a source at a time.
2. `revenue_gap` and `uncategorised_share` look at the latest finished month only, so 24 months of history don't fill the list on day one. When the next month finishes, last month's item closes and the new month is checked.
3. `growth_capped` looks at Base only, the scenario the headline runway uses.
4. `runway_moved` doesn't close itself: it reports something that happened.
5. Every Medium item goes in the morning email, as the plan says. Nothing Low ever does.
6. "{days} days apart" for a possible duplicate is the count of calendar days between the two dates the message shows beside it (3 Dec 2026). The run saves the pair and its amount; the names and dates come from the two transactions in the books.
7. "Data out of date" counts a first load still under way from when the source was connected, so a new connection isn't out of date until 36 hours have passed with no good sync (3 Dec 2026).

## Where it's used

- **Wave 4, chunk C** (3 Dec 2026): the rules are built from this page in [`packages/jobs/src/checks`](../../packages/jobs/src/checks/rules.ts), one function per rule, tested on the practice company's answer key. They take the saved run, the connections' sync status and the names and dates behind flagged rows, and return findings (rule, version, priority, "same problem" key, message, how to fix, what "View records" opens, whether it goes in the email).
- **Wave 4, chunk D** (3 Dec 2026): `action_items` keeps the findings ([`reconcile.ts`](../../packages/jobs/src/checks/reconcile.ts) decides what opens, stays and closes). The checks run in [`job.ts`](../../packages/jobs/src/checks/job.ts) when a job finishes:
  - an engine run that succeeded: every rule, on that run (every sync that succeeds, nightly, "Refresh now", first load or a change, asks for one);
  - an engine run that failed: `engine_run_failed` only; the rest of the list stays as it was;
  - a sync, failed or not: `connection_broken` and `data_out_of_date` (a failed sync starts no engine run);
  - "36 hours with no sync" when no sync runs at all needs a clock: chunk E's daily job runs those two rules before each morning email.
- **Wave 4, chunk E** (4 Dec 2026): the morning email, [`morning-email.ts`](../../packages/jobs/src/functions/morning-email.ts). At 7 a.m. on each company's own clock (Arnav, 4 Dec 2026), the two connection rules run first, then one email goes out with the open High and Medium items marked for the email and never emailed, High first. Each item sent is stamped `emailed_at`, so it is never sent twice; with nothing new, no email goes out (rule 6 above). It goes to the company's owners and admins until the notification settings (chunk F), and only to test addresses until the real sending domain exists.
- **Wave 3** (chunk F): the Action required page and the action cards show the message, "How to fix" as the suggested next step, and "View records".
- **Wave 5** (chunk H): `runway_moved` and the brief in the email.
