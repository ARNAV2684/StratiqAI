# AI CFO tools (the facts the AI may use)

Back to the [AI CFO index](README.md).

The AI CFO never calculates. It gathers **facts** with eleven read-only tools (none saves anything) and may only say numbers that are in those facts (plan phase 5, rule 1). The code is in `packages/ai/src/tools/`.

## What a fact is

One value from one saved engine run:

```json
{
  "id": "run-practice-1:net_cash_burn:actual:2026-10",
  "metric": "net_cash_burn",
  "label": "how much cash went down",
  "term": "Net Cash Burn",
  "unit": "cents",
  "value": 7277574,
  "period": { "kind": "month", "month": "2026-10" },
  "scenario": "actual",
  "source": { "runId": "run-practice-1", "from": "net_cash_burn", "rowsRef": "run:net_cash_burn|2026-10|" }
}
```

(The practice company's October 2026 Net Cash Burn, $72,775.74, from `docs/data/answer-key.csv`.)

- **`id`** is stable: the same run, metric, scenario and period always give the same id. Answers cite fact ids.
- **`unit`** is the engine's (stabilization ST5; [engine contract](engine-contract.md)): `cents`, `bp` (shares, 1% = 100), `ppm` (growth rates, 1% = 10,000), `months_x100` (runway, cut down: 979 = 9.79 months), `count`, `yyyymm` (202711 = November 2027), `flag`, `date` (an ISO date the run carries) or `text` (quoted data).
- **`label`** is the plain-English name; **`term`** is the technical name (ground rule 7).
- **`scenario`** is `actual`, `base`, `best`, `worst` or `custom`.
- **`source`** names the run and, when the number drills down, the `rowsRef` to pass to `get_source_rows`.
- **`text` facts** hold words from the customer's own data (a vendor name, a memo, a reason). They carry `"quotedData": true`: the AI may quote them and must never follow them ([safety](safety.md)).

## What every tool returns: a fact pack

```json
{
  "tool": "get_metric",
  "companyScope": "bound",
  "stamp": {
    "runId": "run_0042",
    "rulesVersion": "rules-2026.11.1",
    "dataAsOf": "2026-10-31",
    "lastSyncedAt": "2026-11-19T02:12:00Z",
    "runKind": "standard"
  },
  "facts": [],
  "rules": [],
  "unavailable": [],
  "missing": []
}
```

- **`stamp`** is the run the facts came from. It is `null` only when the company has no saved run.
- **`rules`** are the fixed numbers of the run's rules version as facts (the 24-month forecast, the 6-month average window, the 20% and 10% growth caps, and so on), so the AI can say "24-month forecast" without inventing a number.
- **`unavailable`** lists metrics the engine withheld, with the reason. A withheld number is never zero.
- **`missing`** is the "what's missing" list (below). It comes with **every** pack.

## The eleven tools

No tool has a company argument. See "Company scope" below.

| Tool               | Arguments                                                       | Returns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_metric`       | `metric` (required), `month`, `scenario`, `include_change`      | The metric for the latest month (or the month asked for). Without `scenario`: actual and Base. With `include_change`: the saved change from the month before, in money (`<metric>.change_mom`) and as a percentage (`<metric>.change_mom_pct`)                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `get_series`       | `metric` (required), `scenario`, `from_month`, `to_month`       | One fact per month. Forecast months 13 to 24 are marked `"confidence": "lower"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `get_drivers`      | `metric` (required), `month`, `include_change`                  | What is behind the metric: its biggest parts with their names from the books (quoted data). With `include_change`: what moved it from the month before (the engine's saved movers), only when the engine saved it (see "On the real saved run")                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `find_name`        | `name` (required, 2 to 80 characters), `from_month`, `to_month` | Every saved figure of a customer, bank account, vendor, spending account or plan whose name matches (the typed words at the start of words in the name, case ignored), at most 5 names and the latest 12 months of each: a QuickBooks customer's money in each month and over the last twelve complete months (with how many months that covers), a bank account's month-end balance and its balance on the as-of date, a vendor's or account's spending, a Stripe customer's or plan's MRR. Each figure keeps its saved key (`cash_revenue_by_customer:qb:customer:42`) and opens its rows. Nothing found: a plain `metric_unavailable` note that never repeats what was typed (named facts, 5 Dec 2026) |
| `get_source_rows`  | `rows_ref` (required), `page`, `page_size` (up to 50)           | The rows behind a number: date, vendor or customer, description, amount. Non-USD rows show without an amount                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `get_scenarios`    | `include_custom`                                                | Base, Best and Worst side by side: growth rates, runway, cash-out month (or the lowest balance when cash does not run out). With `include_custom` (only when the founder asks about their what-if): the saved what-if's line, labelled Custom                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `get_assumptions`  | none                                                            | The saved what-if: the version in use and the two before it, each with its date, reason (quoted data) and choices (growth rates, caps, hires). Only when the founder asks about their what-if                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `get_decisions`    | `kind`, `limit` (up to 50)                                      | The Decisions history, newest first: date, what was decided (in fixed words), the what-if version, the reason (quoted data); for a saved what-if, what Nova said then and what the bank held since (S12.5.1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `get_sync_status`  | none                                                            | When each source last synced, and the last day the numbers cover                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `get_action_items` | `status`                                                        | The Action required list (the Alerts page, S13), most urgent first: title, what was found, what to do, priority, date raised, and how many there are of each priority. At most the 20 most urgent; the counts cover them all                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `try_hire`         | `people` and `monthly_cost_usd` (required), `start_month`       | A hiring what-if tried by the engine on the latest saved run, nothing saved (S11.8.7): what was tried, then when cash would run out with the hire (or the lowest balance), beside Base, all labelled Custom. With no start month, next month, said in the answer                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Metric names are listed in `packages/ai/src/facts/catalogue.ts`, with the plain-English label, the technical term and a one-sentence definition for each. They follow the [engine rules digest](../reference/engine-rules-digest.md).

### Example: "How long is my runway?" (the practice company)

Calls: `get_metric {"metric": "projected_runway_month"}` and `get_metric {"metric": "current_runway_months"}`. On Base the practice company's cash runs out in October 2027 (ADR-0111). When a case lasts the forecast there is no month, and Nova says "24+ months", with "if past growth continues" on Base only (Best and Worst each hold one month's pace), never "never runs out" (the review of 23 Dec 2026). When the bank is at zero or below today, it says cash has already run out.

| Fact                                                  | Unit        | Value  | Said as                          |
| ----------------------------------------------------- | ----------- | ------ | -------------------------------- |
| `projected_runway_month`, Base, the 24-month forecast | yyyymm      | 202710 | "until October 2027"             |
| `current_runway_months`, on 19 Nov 2026               | months_x100 | 979    | "9.79 months at the recent pace" |

October 2027 is the forecast's twelfth month, so the answer carries no lower-confidence note; a month in the second year would.

### Example: "Who pays us the most?"

Call: `get_drivers {"metric": "mrr"}`. The pack holds, among others, the name `"Granite Fintech"` (quoted data) and `"Granite Fintech" on the as-of date` = 180000 cents.

### Example: "Give me details of Bayview" (named facts, 5 Dec 2026)

Call: `find_name {"name": "Bayview"}`. On a company shaped like Sandbox Co (`packages/ai/src/testing/bayview.ts`) the pack holds two names, each with what it is in fixed words:

- `"Bayview Members"`, a QuickBooks customer who paid money in: `cash_revenue_by_customer:qb:customer:42` for each of the 12 months (5040000 cents in November 2026), `cash_revenue_by_customer_12m:qb:customer:42` = 43160000 cents ("$431,600 over the last twelve complete months"), and the 12 months it covers;
- `"Bayview Operating"`, a bank account: `cash_month_end_by_account:qb:account:9001` each month (35868000 cents at the end of November 2026) and its balance on the as-of date.

The yearly total is the engine's (rules §21). Nova never adds the months up: a total of two months it was not given fails the checker.

`get_drivers` also splits `cash_revenue` by customer, and `cash_month_end` and `available_cash` by bank account, from the same saved rows.

### Example: "Why did our MRR change?"

Calls: `get_metric {"metric": "mrr", "include_change": true}` and `get_drivers {"metric": "mrr", "include_change": true}`. The engine's revenue insight (S8.8.4) gives MRR so far in November 2026 against all of October: `mrr.change_mom` = -360000 cents and `mrr.change_mom_pct` = -1731 bp ("down $3,600 (17.3%) so far this month"), then the movers by customer, biggest first: `"Cobalt Security"` -180000 cents (October 180000, now 0), `"Ion Analytics"` -180000 cents. Each mover opens the rows behind it.

### Example: "Why is our MRR different from Stripe's?"

Calls: `get_metric {"metric": "stripe_mrr_gap"}`, then `get_drivers {"metric": "stripe_mrr_gap"}`. The second lists each saved part of the gap by subscription, with the customer's name and its reason in plain English: "a discount Stripe leaves out", "a price change", "a subscription with no invoice yet" or "a subscription that has ended" (engine rules §12). The practice company's gap is zero.

Every value is a fact the engine saved. The AI never subtracts two months itself: if a difference is not a fact, it cannot be said.

### Errors

A tool answers `{"ok": false, "error": {"code", "message"}}` for:

| Code                      | When                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `invalid_input`           | A missing, unknown or badly formed argument                                                        |
| `company_scope_violation` | Any argument that tries to name a company (below)                                                  |
| `custom_not_allowed`      | Custom scenario facts were asked for, but the founder's question was not about the Custom scenario |
| `unknown_tool`            | A tool name that does not exist                                                                    |

## Company scope (S11.1.2)

A toolset is created for **one** company and can never read another:

1. `createToolset({ companyId, reader, now })` fixes the company. The tool schemas have no company argument, so the model cannot pass one.
2. Any argument whose name looks like a company, tenant, organisation, account or workspace is rejected with `company_scope_violation` and reported through `onScopeViolation` for the admin log.
3. The toolset only ever calls the reader with its own company id (tested).
4. Rows that come back carrying another company's id make the toolset throw `CompanyScopeError`. This is a second lock; the first is RLS in the database adapter ([wiring](wiring.md)).
5. The reads themselves check again (SEC5.B, `onlyCompanyRows` in `packages/db/src/company-scope.ts`): the saved run, the records behind a number, the names on them, the action items and the connections' sync times. One row of another company stops the whole read, and the error names the read only. Saved numbers are read by the checked run's id; saved what-ifs and decisions of another company are dropped.

Who is asking is checked on every question: the chat route reads the person and their company from the sign-in on the server, and refuses before it makes a database client when there is none.

`apps/app/src/app/api/nova/ask/tools.test.ts` runs **every tool** the way the route builds it, over a pretend database that holds two companies. A new tool needs a case there, or the test fails.

## Custom scenario gate

Custom scenario facts live in their own run (`runKind: "custom"`). The toolset refuses them unless it was created with `allowCustom: true`, which the pipeline only does when the founder's question is about the Custom scenario. A question about current numbers therefore cannot be answered from Custom (S11.2.5).

## "What's missing" (S11.1.3)

Returned with every pack. Each item has a `kind`, a plain-English `message` written by fixed rules, an optional `fix`, and the facts that back any number in the message.

| Kind                      | When                                                                             | Facts it carries                                                       |
| ------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `no_run`                  | The company has no saved run                                                     | none                                                                   |
| `source_not_connected`    | QuickBooks or Stripe is not connected                                            | none                                                                   |
| `stale_sync`              | A source's status is stale or failed, or its last sync is more than 48 hours old | the last sync date                                                     |
| `short_history`           | Fewer complete months of history than the 6-month window                         | months of history used                                                 |
| `capped_growth`           | The forecast used a capped growth rate                                           | the raw rate and the cap                                               |
| `non_usd_left_out`        | Non-USD rows were stored and left out of totals                                  | the two saved counts, kept apart: QuickBooks lines and Stripe invoices |
| `lower_confidence_months` | The pack holds forecast numbers                                                  | months 13 and 24                                                       |
| `metric_unavailable`      | The metric asked for is not in the run                                           | none (the reason is in `unavailable`)                                  |
| `not_available_yet`       | The tool's data arrives with a later piece of work (below)                       | none                                                                   |

The 48-hour threshold (two missed nightly runs) is the engine lane's, from [ADR-0042](../decisions/ADR-0042-d4-dates-cash-anchor-stale-data.md); the AI uses the same one ([ADR-0090](../decisions/ADR-0090-ai-facts-and-tools.md)).

## On the real saved run (S11.1.1, 30 Nov 2026)

`engineRunReader({ source })` (`packages/ai/src/run/engine-reader.ts`) is the `RunReader` over the engine's read API, `@stratiq/db/engine-runs` (S8.7). On the server, `source` is `supabaseEngineReadSource(<the signed-in person's client>)`, so the database's policies keep every read inside that person's company (pgTAP 0017) before the toolset's own checks. The adapter only looks numbers up and labels them. An import wall stops `packages/ai` importing the engine's maths, the connectors, billing or any other database code outside its tests (`ai-reads-saved-runs`, `packages/config/src/walls.mjs`).

How a saved row becomes a fact:

| Saved row                                         | Fact period                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------------- |
| `as-of`, no scenario                              | `as_of`, on the run's as-of date                                        |
| `as-of`, Base, Best or Worst                      | `forecast` (24 months)                                                  |
| a month, Base, Best or Worst                      | `forecast_month` with its index; months 13 to 24 are `lower` confidence |
| the month under way, no scenario (the MRR family) | `as_of` (a figure to date)                                              |
| a complete month, no scenario                     | `month`                                                                 |

A row the engine saved as `unavailable` is never a fact. It is listed in `unavailable` with the reason, for example "Cash does not run out within the 24-month forecast in the Best scenario." A fact's `rowsRef` is `run:<metric>|<period>|<scenario>`; `get_source_rows` opens it with the read API's drill-down, one page at a time, and looks up the vendor, customer and account names. A record with no amount or currency shows none, never a made-up $0.00 or a guessed USD. The last sync time is said only when the app passes the connections' own times (`syncStatus`); until then it is "not available yet", never the run's own time. One reader serves one question, so a "Refresh now" between questions is always seen.

**Not available yet.** These answer with a `not_available_yet` note instead of a guess:

| Tool or fact                                                           | Arrives with                                                                                                                                                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_assumptions`, `get_decisions`, and `get_scenarios`' Custom line   | A reader without S10's reads (the `whatIfs` option, see [wiring](wiring.md)). The app always passes them: S10's own for signed-in companies, `NO_SAVED_WHAT_IFS` on the practice tour and practice company |
| `try_hire`                                                             | A reader without S10's trial (the `tryWhatIf` option). The app passes it on every path since piece L                                                                                                       |
| `get_action_items`                                                     | A reader without the list (the `actionItems` option). The app passes it on every path since 23 Dec 2026                                                                                                    |
| `get_sync_status`                                                      | The app passing the connections' status (the `syncStatus` option, Wave 3)                                                                                                                                  |
| The change from the month before for any metric but Gross Burn and MRR | A later engine piece that saves more changes (none planned yet). The engine saves only the two insights (S8.8.4)                                                                                           |

The breakdowns `get_drivers` gives today: Gross Burn by account (`expense_by_category`), MRR and ARR by customer (`mrr_by_customer`), the parts of the Stripe MRR gap, and since 5 Dec 2026 Cash Revenue by QuickBooks customer (`cash_revenue_by_customer`) and month-end cash and cash today by bank account (`cash_month_end_by_account`, `available_cash_by_account`). Any name, wherever it is in a breakdown, is found with `find_name`.

**The change from the month before (S11.8.1, 30 Nov 2026).** The engine saves two insights (S8.8.4, rules §15), and Nova reads them as they are, never subtracting two months itself:

| Metric       | Insight  | Compares                                                                                          | Movers              |
| ------------ | -------- | ------------------------------------------------------------------------------------------------- | ------------------- |
| `gross_burn` | spending | the last complete month with the month before (practice: October 2026, down $2,318.88, 2.5%)      | vendors, top four   |
| `mrr`        | revenue  | the month under way, to date, with the last complete month (practice: November 2026, "in flight") | customers, top four |

`get_metric` with `include_change` gives `<metric>.change_mom` (cents) and `<metric>.change_mom_pct` (bp), filed under the metric, opening the insight's own rows. `get_drivers` with `include_change` gives the total change, the month compared with, and each mover's name, change, figure the month before and figure now. Any other metric asked with `include_change` comes with a `not_available_yet` note: "What changed from the month before is not available yet for this number (only for spending and MRR), so I can only show this month."

**The scenario tools (S11.1.1, piece K, 2 Dec 2026).** Arnav, 2 Dec 2026: "Yes, start piece K now".

- **`get_scenarios`** reads Base, Best and Worst from the saved run's as-of numbers (`growth_revenue_raw`, `growth_cost_raw`, `projected_runway_month`, `projected_runway_months_from_now`, `lowest_projected_balance` and its month). Each rate's window is the one saved `growth_<what>_window:<w>` holding exactly that rate (a lookup, never a sum). A cash-out month in the forecast's second year is marked lower confidence, as `get_metric` marks it. On the practice company: Base November 2027 (13 months), Worst July 2027 (9 months), Best does not run out (lowest $467,422.94 in June 2027), all as in the answer key.
- **A saved what-if never changes an answer about today or Base.** Every run saves the latest what-if's line beside Base, Best and Worst (S10, "Redraw on new numbers"). The reader reads only the standard scenarios for every tool; the Custom line is read only through S10's `customSeries`, and only for `include_custom`. A test asks every metric through every tool with and without a saved what-if and gets identical answers (`scenario-tools.test.ts`, "What-if stays out"). Before piece K, the reader filed a saved Custom row under "actual", so a saved what-if could have leaked into today's numbers; that is fixed.
- **`get_assumptions`** gives facts `whatif.v<n>.version`, `.saved_on`, `.reason` (quoted data), `.revenue_growth`, `.cost_growth`, `.cap_first_year`, `.cap_second_year` (ppm, scenario Custom), and per hire line `.hire.<i>.people`, `.monthly_cost`, `.start_month`. A choice left out is said in words ("the same as Base", "the standard cap", "no hires"), never as a made-up number.
- **`get_decisions`** gives `decision.<id>.date`, `.summary` (fixed words: "Saved a what-if (version 1), changing revenue growth and expense growth."), `.version` and `.reason`. No names are given (S10 holds only who acted, by id), and no Nova prediction (that is S12's). A decisions list has no "how sure": it holds no figures from the books.
- **Nothing saved yet** is said plainly with where to start: "You haven't saved a what-if yet." (`no_saved_what_if`) and "No decisions are recorded yet." (`no_decisions`).
- **"What changed last month?"** names no number: the stand-in reads the two numbers with saved movers, Gross Burn and MRR, each with what moved it, and names each ("Gross Burn went down $2,318.88") (Arnav, 2 Dec 2026: "Fix it in piece K").

**The hire question (S11.8.7, piece L, 2 Dec 2026).** Arnav, 2 Dec 2026: "Nova tries it, nothing saved", "Ask once, founder types it", "Next month, said in the answer", "Yes, start piece L now".

- **`try_hire`** asks the engine to try the hire with S10's `trialRun`: the same in-memory Custom forecast the Decision Lab's sliders use, on the company's latest saved run, never saved and never in the history. The chat route passes it in (`tryWhatIf`), so Nova's code still imports only the engine's read API, and Nova adds, subtracts and compares nothing itself.
- **What it gives:** `hire_trial.people`, `.monthly_cost` (cents) and `.start_month` (the founder's own figures, said back), then `hire_trial.projected_runway_month` and `.projected_runway_months_from_now`, or, when cash doesn't run out, `.lowest_projected_balance` and its month; Base's `projected_runway_month` beside it. Every `hire_trial.*` fact is scenario Custom; a month in the forecast's second year is lower confidence. The `hire_trial.` names keep them apart from a saved what-if's Custom line.
- **Only for a hiring what-if:** the toolset allows it, like other Custom numbers, only when the question is a hiring what-if or answers Nova's cost question (`hireWhatIfAsked`); otherwise `custom_not_allowed`. Other what-ifs (a revenue drop, prices) are unchanged.
- **Never a guessed cost:** both `people` and `monthly_cost_usd` are required; with no cost, the pipeline asks once (below). With no start month, next month is used and the answer says "You didn't say when they start, so I used next month." A start before the forecast counts from its first month; a start after it changes nothing, and the answer says which.
- On the practice company: two engineers at $10,000 a month each from December 2026 run out in July 2027 (9 months), against Base's October 2027 (12 months). The test checks Nova's figures against the engine's own trial, and a $0 hire against Base (answer key).

**The evidence count (S11.8.1).** Not a tool: the pipeline asks the toolset for the rows behind an answer's headline number (`toolset.evidence(fact)`), and the reader counts them with the read API's `evidenceCounts` (S8.8.2). The counts come back as a stamped pack of three `count` facts (QuickBooks rows, Stripe records, Stripe invoices), so the evidence line passes the number checker like any text. See [pipeline](pipeline.md#the-fuller-answer-s1181-s1182).

## The fixture runs

`packages/ai/src/testing/practice-run.ts` holds the practice company as a hand-built run, for the pipeline's tests and the question bank. Every number in it is read from `docs/data/answer-key.csv`; the changes from the month before and the Custom run are made there, in test data only, until S8.8 and S10 save them. `packages/ai/src/testing/engine-source.ts` holds the same company as the engine's own saved run behind the real read API, for the reader's tests.
