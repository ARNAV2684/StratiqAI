# Data dictionary

Back to the [data index](README.md).

Every table that holds a company's books, and every column, in plain English (S5.2.8). Examples are from the practice company, Fernhollow Software (`fixtures/practice-company/`). The tables are made by migration `supabase/migrations/20261126142429_canonical_data.sql`. The cleaning rules behind the columns (how `cash_flow_class` is chosen, how ids are built) are in [canonical-shapes.md](canonical-shapes.md).

**How the data moves:** QuickBooks and Stripe send objects → each is stored exactly as received in `raw_records` → the cleaner builds the cleaned rows from it (`qb_*`, `stripe_*`, `counterparties`, `record_links`) → the engine reads only the cleaned rows, and only the fields the [metric map](metric-map.yaml) allows.

**Who sees what:** a company's members read its rows. StratiqAI staff see `connections` and `sync_runs` (status, not numbers); every other table only with an open break-glass access ([roles](../security/roles.md)). Nobody signed in writes any of these tables: only the server's own key does (the sync jobs, and `pnpm fixtures:load`).

## Money, dates and ids

| Kind     | How it's stored                                                                          | Example                                             |
| -------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Money    | Whole cents, never decimals (`*_cents`)                                                  | `350000` = $3,500.00                                |
| Dates    | A calendar date in UTC (`*_date`)                                                        | `2026-02-16`                                        |
| Months   | `YYYY-MM` text                                                                           | `2025-11`                                           |
| Currency | Lower-case ISO code                                                                      | `usd`                                               |
| Row id   | Built from the source's own id, so a re-sync finds the same row; unique within a company | `qb:account:80`, `stripe:invoice:in_PC000000000105` |

## Columns on every cleaned row

| Column       | Meaning                                                                                      | Example                       |
| ------------ | -------------------------------------------------------------------------------------------- | ----------------------------- |
| `company_id` | The StratiqAI company the row belongs to                                                     | Practice Co's id              |
| `id`         | Our row id (above)                                                                           | `qb:line:1211:94:1`           |
| `source`     | Where it came from: `quickbooks` or `stripe`                                                 | `quickbooks`                  |
| `source_id`  | The id the source gave it                                                                    | `1211:94:1`                   |
| `currency`   | The row's currency                                                                           | `usd`                         |
| `raw_ref`    | Where its exact raw copy is                                                                  | `quickbooks/accounts.json#35` |
| `version`    | 1, then +1 each time the source edits it                                                     | `1`                           |
| `deleted_at` | When the source deleted it. Rows are marked, never erased; the engine skips them             | empty                         |
| `synced_at`  | When we last wrote the row                                                                   | `2026-11-26 09:00`            |
| `is_non_usd` | **Flag (S5.2.6).** True when `currency` isn't `usd`. Stored, but left out of every sum       | `false`                       |
| `livemode`   | Stripe rows only. **Flag:** false for test-mode records, which count only for a test company | `false`                       |

`record_links` has only `company_id`, `id`, its own columns and `synced_at`.

## Connections and syncs

### `connections`: one per company and source

| Column                           | Meaning                                                                                 | Example                          |
| -------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------- |
| `id`                             | The connection's id                                                                     | (a uuid)                         |
| `company_id`                     | The company                                                                             |                                  |
| `source`                         | `quickbooks` or `stripe`                                                                | `stripe`                         |
| `status`                         | `pending`, `connected`, `error` or `disconnected`                                       | `connected`                      |
| `scopes`                         | What the company allowed us to read                                                     | `{read_only}`                    |
| `external_account_id`            | Not used for Stripe: the account id stays in the secret store (ADR-0071)                | empty                            |
| `external_account_hash`          | A fingerprint (sha256) of the Stripe account id, to find the company for a webhook      | `5be1…`                          |
| `method`                         | `connect` (one-click), `direct_key` (the practice sandbox or a pasted key), `oauth`     | `direct_key`                     |
| `livemode`                       | False for a test-mode connection                                                        | `false`                          |
| `token_ref`                      | The name of the encrypted secret holding the access token. **Never the token itself**   | `connection/stripe/<company id>` |
| `disconnected_at`                | When it was disconnected; the data stays, marked disconnected                           |                                  |
| `environment`                    | QuickBooks: Intuit's `sandbox` or `production`. Empty for Stripe                        | `sandbox`                        |
| `refresh_token_expires_at`       | QuickBooks: when the sign-in approval lapses if it is never used; we warn 14 days ahead | (a time)                         |
| `connected_by`                   | The person who connected it                                                             | (a profile id)                   |
| `connected_at`, `last_synced_at` | When it was connected, and last read                                                    |                                  |

Every change to a connection is written to the audit log. The secret itself is in Supabase Vault under `token_ref`, reached only through `connection_secret_put`, `connection_secret_get` and `connection_secret_delete`, which only the server's own key may call (ADR-0021).

### `sync_runs`: one per sync

| Column                      | Meaning                                                                          | Example                    |
| --------------------------- | -------------------------------------------------------------------------------- | -------------------------- |
| `source`                    | `quickbooks`, `stripe`, or `fixture` (the practice loader)                       | `fixture`                  |
| `kind`                      | `first_load` (24 months), `nightly`, `refresh` ("Refresh now") or `fixture_load` | `fixture_load`             |
| `status`                    | `running`, `succeeded` or `failed`                                               | `succeeded`                |
| `started_at`, `finished_at` | When it ran                                                                      |                            |
| `counts`                    | Rows written per kind, no amounts                                                | `{"qb_ledger_lines": 933}` |
| `error`                     | What went wrong, in words. Never a token or a customer's details                 | empty                      |

A QuickBooks sync's `counts` also say what the checks found (S7.5, S7.6.1): `ledger_lines` (the lines QuickBooks holds now), `quantity_only_lines` (an "Inventory Adjust" with no amount), `no_account_zero_lines` ($0 lines in QuickBooks' "Not Specified" section), `cleaning_problems`, `tie_out_checks` and `tie_out_gaps` (our totals against QuickBooks' own reports), and one `tie_out_gaps:<YYYY-MM>` per month that differs, so the Connections page can name it. Both sources' syncs also record `payouts_matchable` and `payouts_matched`: the Stripe payouts that could be matched to a QuickBooks bank deposit, and those that were (the match rate, S7.4.5).

### `sync_cursors`: where a sync job stopped (server only)

One row per company, source, job and step (`first-load` / `invoice`), so a job that is stopped carries on where it was: `cursor` (the last object read, never a token), `done`, `count` (objects so far), `meta` (values the job must keep, such as the start of its date window), `updated_at`. Nobody signed in can read it.

### `processed_events`: events already handled (server only)

`source`, `event_id` and `processed_at`: a Stripe event that arrives twice (a webhook and the nightly catch-up) is handled once. Nobody signed in can read it.

### `connector_locks`: one worker at a time (server only)

A lease per key (`quickbooks-token:<company>`): `holder` (who has it) and `expires_at`. Intuit swaps a QuickBooks refresh token every time it is used, so only one worker at a time may refresh a company's tokens. Taken and given back only through `connector_lock_acquire` and `connector_lock_release`, which only the server's key may call. Nobody signed in can read it.

## The raw store

### `raw_records`: an exact copy of everything received (S5.2.2)

Append-only: a row is never changed. A changed object is stored again with the next `version`; the same object received twice in a row is stored once. Content that goes back to an earlier copy is a new version (A, B, then A again is three versions).

| Column                   | Meaning                                                                    | Example                               |
| ------------------------ | -------------------------------------------------------------------------- | ------------------------------------- |
| `id`                     | A running number                                                           | `1042`                                |
| `source`                 | `quickbooks` or `stripe`                                                   | `stripe`                              |
| `object_type`            | What it is: Stripe's `object` word, QuickBooks' entity name, or the report | `invoice`, `Account`, `GeneralLedger` |
| `source_id`              | Its id at the source (for a monthly report, the month)                     | `in_PC000000000105`, `2025-11`        |
| `payload`                | The object exactly as received                                             | (JSON)                                |
| `payload_hash`           | A fingerprint of the payload (sha256), to spot the same copy twice         | `9f2c…`                               |
| `sync_run_id`            | The sync that received it                                                  |                                       |
| `received_at`, `version` | When, and which copy                                                       | `1`                                   |
| `deleted`                | True when the source said it was deleted. Nothing is erased                | `false`                               |
| `source_timestamp`       | How fresh the copy is (seconds): the fetch time, or the event's time       | `1793491200`                          |

### `data_coverage`: what period the data covers

Written after every successful QuickBooks and Stripe sync, from the rows actually stored (`refreshDataCoverage` in `@stratiq/db/connectors`; the rule is `dataCoverage` in `@stratiq/connectors`): the books start on the first day with a stored, not-deleted ledger line, and the data is up to date as of the day before the older of the connected sources' last successful syncs, in the company's timezone (Arnav, 3 Dec 2026: "First day with an entry", "Day before the older sync"). With no books, no QuickBooks connection, or a source still on its first load, the note is left as it is. The engine runs only on a company that has one (lesson E82). The fixture scripts write it from the fixture's `company.json`.

| Column         | Meaning                       | Example      |
| -------------- | ----------------------------- | ------------ |
| `covered_from` | The first day the books cover | `2024-11-01` |
| `data_as_of`   | The last day                  | `2026-11-19` |

## QuickBooks

### `qb_accounts`: the chart of accounts

| Column                             | Meaning                                                                                       | Example                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `name`                             | The founder's own name for the account                                                        | `Hosting & Infrastructure`                    |
| `fully_qualified_name`             | With its parents                                                                              | `Payroll Expenses:Wages`                      |
| `account_type`, `account_sub_type` | QuickBooks' type and sub-type                                                                 | `Cost of Goods Sold`, `SuppliesMaterialsCogs` |
| `classification`                   | `Asset`, `Liability`, `Equity`, `Revenue` or `Expense`                                        | `Expense`                                     |
| `parent_id`                        | The parent account's row id                                                                   | empty                                         |
| `cash_flow_class`                  | How money through it counts: `cash`, `card`, `financing`, `setup`, `investing` or `operating` | `operating`                                   |
| `is_bank`                          | Counts as cash                                                                                | `false`                                       |
| `bank_needs_confirmation`          | Might be a bank account; the founder hasn't said                                              | `false`                                       |
| `is_uncategorised`                 | **Flag.** Uncategorized Income, Expense or Asset, or Ask My Accountant                        | `false`                                       |
| `active`                           | Still in use                                                                                  | `true`                                        |

### `qb_ledger_lines`: the General Ledger, line by line (these drive the numbers)

| Column               | Meaning                                                            | Example                  |
| -------------------- | ------------------------------------------------------------------ | ------------------------ |
| `txn_id`, `txn_type` | The transaction this line belongs to, and its kind                 | `qb:txn:1211`, `Expense` |
| `txn_date`           | The transaction's date                                             | `2025-12-08`             |
| `doc_number`         | The number on the document                                         | empty                    |
| `account_id`         | The account it posts to                                            | `qb:account:94`          |
| `amount_cents`       | Positive when the account's balance goes up                        | `189797` ($1,897.97)     |
| `balance_cents`      | The account's running balance after it, as QuickBooks reported     | `2158620`                |
| `line_order`         | Its place in the account's history (keeps same-day lines in order) | `14`                     |
| `counterparty_id`    | The vendor or customer on the line                                 | `qb:vendor:204`          |
| `memo`               | The line's note                                                    | `Software subscriptions` |
| `basis`              | `accrual` (V1) or `cash`                                           | `accrual`                |
| `is_opening_balance` | **Flag.** Part of a setup entry, not real activity                 | `false`                  |

### `qb_report_totals`: QuickBooks' own totals (only to double-check)

| Column                  | Meaning                                                                                                                                                      | Example              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| `report`                | `ProfitAndLoss` or `BalanceSheet`                                                                                                                            | `ProfitAndLoss`      |
| `month`                 | The month (a balance sheet is as of its last day)                                                                                                            | `2025-11`            |
| `row_key`               | Which total: `total_income`, `total_cogs`, `total_expenses`, `total_other_income`, `total_other_expenses`, `net_income`, `total_bank_accounts`, or `account` | `total_income`       |
| `account_id`            | The account, when `row_key` is `account`                                                                                                                     | empty                |
| `amount_cents`, `basis` | The total, and its basis                                                                                                                                     | `2870000`, `accrual` |

### `counterparties`: customers and vendors, both sources

| Column | Meaning                | Example           |
| ------ | ---------------------- | ----------------- |
| `kind` | `customer` or `vendor` | `vendor`          |
| `name` | Their name             | `State Tax Board` |

## Stripe (the company's own Stripe, read only)

Never StratiqAI's billing ([the two Stripes](../architecture/two-stripes.md)).

| Table                                  | Columns (beyond the ones on every row)                                                                                                                                                                                                                                                                                                                                                                   | Example                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `stripe_customers`                     | `name`, `created_date`                                                                                                                                                                                                                                                                                                                                                                                   | `Evergreen Labs`, `2025-06-16`                 |
| `stripe_products`                      | `name`                                                                                                                                                                                                                                                                                                                                                                                                   | `Scale`                                        |
| `stripe_prices`                        | `product_id`; `unit_amount_cents`; `price_type` (`recurring` or `one_time`); `interval` (`day`, `week`, `month`, `year`) and `interval_count`                                                                                                                                                                                                                                                            | Scale: `350000` a `month`                      |
| `stripe_subscriptions`                 | `customer_id`; `status` (Stripe's word; MRR doesn't use it); `price_id` and `quantity` now; `start_date`, `canceled_date`, `ended_date`; `discount_percent_off`                                                                                                                                                                                                                                          | `active`, from `2025-06-16`                    |
| `stripe_invoices`                      | `customer_id`, `subscription_id`, `number`; `status` (`draft`, `open`, `paid`, `uncollectible`, `void`); `invoice_date`, `paid_date`; `subtotal_cents`, `discount_cents`, `tax_cents`, `total_cents`                                                                                                                                                                                                     | `FERN-009-0007`, paid, `350000`                |
| `stripe_invoice_lines` **(drive MRR)** | `invoice_id`, `customer_id`, `subscription_id`, `price_id`, `product_id`; `line_type` (`subscription` or `invoiceitem`); `is_recurring` (only these feed MRR); `proration`; `quantity`; `amount_cents` before discounts; `discount_cents`; `amount_net_cents` (= amount − discount, what MRR uses); `period_start_date` and `period_end_date` (the day after the last day); `interval`, `interval_count` | Growth, `180000`, `2026-02-16` to `2026-03-16` |
| `stripe_charges`                       | `customer_id`, `invoice_id`; `amount_cents`, `amount_refunded_cents`; `status` (`succeeded`, `failed`, `pending`); `charge_date`; `failure_code`                                                                                                                                                                                                                                                         | `350000`, `succeeded`                          |
| `stripe_refunds`                       | `charge_id`, `amount_cents`, `status`, `refund_date`                                                                                                                                                                                                                                                                                                                                                     | `50000` on `2026-04-22`                        |
| `stripe_payouts`                       | `amount_cents`, `status`, `created_date`, `arrival_date` (reaches the bank)                                                                                                                                                                                                                                                                                                                              | `1554960`, arrives `2025-12-21`                |
| `stripe_balance_transactions`          | `type` (`charge`, `refund`, `payout`, …); `amount_cents`, `fee_cents`, `net_cents`; `created_date`, `available_on_date`; `source_object_id` (the charge, refund or payout); `payout_id` (the payout it went out in)                                                                                                                                                                                      | charge `180000`, fee `6150`, net `173850`      |

## Links between the two sources

### `record_links`

| Column             | Meaning                                  | Example                           |
| ------------------ | ---------------------------------------- | --------------------------------- |
| `kind`             | V1: `stripe_payout_bank_deposit`         |                                   |
| `stripe_payout_id` | The Stripe payout                        | `stripe:payout:po_PC000000000001` |
| `qb_txn_id`        | The bank deposit it became in QuickBooks | `qb:txn:1010`                     |

How a payout is matched (S7.4.5, `linkPayoutsToDeposits`): a paid, US-dollar payout whose arrival date falls inside the ledger we hold, to a QuickBooks transaction with a line on a bank account for exactly the payout's amount, dated from 1 day before to 5 days after the arrival. A memo naming the payout's ID wins; otherwise the closest date; two equally close are left unmatched, never guessed. Each deposit is used once. The links are worked out again after every sync of either source, and a link that no longer holds is dropped. On the practice company: 26 of 26.

## Saved engine runs (S8.4)

What the engine worked out from the rows above. A run is saved once, with all its results, by `save_engine_run` (the server's own key, one transaction) and is never changed or deleted (only removing the company takes its runs with it). Screens read the newest run that succeeded (`latest_engine_run`); a failed run is kept with its reason and never replaces it. Members read their own company's runs; staff only with an open break-glass access. The drill-down reads a result's sources one page at a time through `engine_result_sources_page` (S8.7.2, the caller's rights, so the same policies decide). The read functions are `@stratiq/db/engine-runs` ([engine index](../engine/README.md#matching-stripe-and-quickbooks-and-the-read-api-s8-chunk-e-30-nov-2026)).

### `engine_runs`: one per run

| Column                | Meaning                                                                                                                                                  | Example                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `trigger`             | What started it: `first_load`, `nightly`, `refresh` (a sync), `webhook` (a change Stripe or QuickBooks sent, S8 chunk E), `custom_saved` (S10), `manual` | `nightly`                       |
| `status`              | `succeeded` or `failed`                                                                                                                                  | `succeeded`                     |
| `as_of`               | The "data as of" date it ran on (empty when it failed before reading)                                                                                    | `2026-11-19`                    |
| `data_version`        | The sync runs it read                                                                                                                                    | `quickbooks:<id>,stripe:<id>`   |
| `rules_version`       | The rules it used ([rules.md](../engine/rules.md))                                                                                                       | `2026.11.29-1`                  |
| `assumptions_version` | The assumptions it used                                                                                                                                  | `L13-L14`                       |
| `input_hash`          | SHA-256 of the inputs it read: the same inputs always give the same fingerprint                                                                          | 64 hex characters               |
| `result_count`        | How many results it saved                                                                                                                                | `2111`                          |
| `error`               | Why it failed, in words. Never a token or a customer's details                                                                                           | `QuickBooks rows could not be…` |

### `engine_results`: a run's numbers

One row per metric × period × scenario, the shape of the answer key ([answer-key-format.md](answer-key-format.md)).

| Column     | Meaning                                                                                                                                                       | Example                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `metric`   | The metric; a keyed one carries its row's ID after the first colon (Arnav, 29 Nov: "By ID, name shown")                                                       | `expense_by_vendor:qb:vendor:56` |
| `period`   | A month, or `as-of`                                                                                                                                           | `2026-10`                        |
| `scenario` | Empty for actuals; `base`, `best`, `worst` for the forecast; `custom` for a saved what-if line (S10: forecast numbers only, read only by the scenarios chart) | `base`                           |
| `value`    | A whole number in `unit`; empty when unavailable                                                                                                              | `12000`                          |
| `unit`     | `cents`, `bp`, `ppm`, `count`, `flag`, `months_x100`, `yyyymm` or `unavailable`                                                                               | `cents`                          |
| `label`    | The name a screen shows for a keyed row; empty otherwise                                                                                                      | `Deskloft Coworking`             |

### `result_sources`: the rows behind each number

| Column       | Meaning                                       | Example               |
| ------------ | --------------------------------------------- | --------------------- |
| `source_ids` | The cleaned rows a result was worked out from | `{qb:line:1010:1, …}` |

A result worked out from other results (net income, the churn rates, runway, the forecast) has no row here. It is traced through its parent numbers: the metric map's `derived_from` names the metrics it is made from, and those lead to their rows (Arnav, 29 Nov 2026: "Through their parent numbers"). The drill-down that follows the chain is S8.7.2 (chunk E).

## What-ifs and decisions (S10.1)

A founder's saved what-if choices and the company's decisions history ([assumptions.md](../engine/assumptions.md), S10 chunk B). Both are only ever added to: no role can change or delete a row (only removing the company takes them with it). Members read their own company's rows; staff only with an open break-glass access. Only the server's own key writes, and the database checks that the person named as saving a what-if or confirming a bank account is the company's owner or an admin (Arnav, 30 Nov 2026: "Owner and admins"). Every new row writes an audit entry with who, what and when, never a value.

### `assumption_sets`: each saved version of a company's what-if

| Column                | Meaning                                                                                  | Example                                                               |
| --------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `version`             | 1, 2, 3 … per company, one above the last                                                | `2`                                                                   |
| `effective_at`        | When it was saved and took effect                                                        | `2026-11-30 10:42+00`                                                 |
| `revenue_growth_ppm`  | The founder's monthly revenue growth in ppm; empty = follow Base                         | `80000` (8%)                                                          |
| `cost_growth_ppm`     | The founder's monthly expense growth in ppm; empty = follow Base                         | empty                                                                 |
| `cap_first_year_ppm`  | The largest monthly growth used in forecast months 1–12; empty = the standard 20%        | `150000`                                                              |
| `cap_second_year_ppm` | The same for months 13–24; empty = the standard 10%                                      | empty                                                                 |
| `hires`               | The hire lines: `people`, `monthly_cost_cents` each, `start_month`; an empty list = none | `[{"people":2,"monthly_cost_cents":1200000,"start_month":"2027-03"}]` |
| `reason`              | Why, in the founder's words (required)                                                   | `Hiring two engineers in March if the seed closes`                    |
| `created_by`          | Who saved it (their login; kept when they leave the company)                             | a user ID                                                             |

### `decision_events`: the decisions history

One row per decision, newest first on screen, 20 at a time (Arnav: "Everything, 20 at a time"). Each kind fills its own columns.

| Column              | Meaning                                                                                                                                                                                                                                                                                                               | Example                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `kind`              | `assumptions_saved`, `item_dismissed` (S13, later) or `bank_account_confirmed`                                                                                                                                                                                                                                        | `assumptions_saved`                                                                               |
| `occurred_at`       | When                                                                                                                                                                                                                                                                                                                  | `2026-11-30 10:42+00`                                                                             |
| `actor_id`          | Who did it (their login)                                                                                                                                                                                                                                                                                              | a user ID                                                                                         |
| `reason`            | Why. Required for a saved what-if and a dismissal; optional for a bank-account confirmation                                                                                                                                                                                                                           | `Push sales harder`                                                                               |
| `assumption_set_id` | A saved what-if: the version it made (one entry per version)                                                                                                                                                                                                                                                          | a version's ID                                                                                    |
| `engine_run_id`     | A saved what-if: the run its save made (`custom_saved`)                                                                                                                                                                                                                                                               | a run's ID                                                                                        |
| `subject_id`        | A dismissal: the action item; a confirmation: the QuickBooks account                                                                                                                                                                                                                                                  | `qb:account:35`                                                                                   |
| `changes`           | A saved what-if: the names of the inputs that changed, never their values                                                                                                                                                                                                                                             | `{revenue_growth,hires}`                                                                          |
| `prediction`        | A saved what-if: Nova's prediction on the save day, read by the database from the run the save made: the as-of date, then for the what-if line and Base (empty when the books were too short for Base) the runway status, its month (`yyyymm`), months from now, and the lowest balance with its month. Never changed | `{"as_of":"2026-11-19","custom":{"runway_status":"runs_out","runway_month":202709,…},"base":{…}}` |
| `answer`            | A confirmation: the founder's answer to "Is this a bank account?"                                                                                                                                                                                                                                                     | `true`                                                                                            |

## Nova's chats and what they cost (S11.5)

Each person's chats with Nova, every question and answer, and when each question was accepted and what it cost ([wiring.md](../ai/wiring.md#5-chats-and-what-they-cost-s1151), S11 Wave 2). Arnav, 30 Nov 2026: a chat is read by **"The person + owner/admins"**; StratiqAI staff **"Only with break-glass"**; deleting a chat is **"Hidden, kept 30 days"**; chats are kept **"12 months"** after the last message. Only the server's own key writes, for the chat's own person, who must be in the company. Only that person hides a chat or brings it back; a hidden chat drops out of owners' and admins' view. Starting, hiding, bringing back and removing a chat each write an audit entry (who, which chat, when; never its title or words). The clean-up (`purge_nova_data()`) runs on demand; its nightly schedule is S13's.

### `conversations`: one person's chat

| Column            | Meaning                                                                                    | Example                  |
| ----------------- | ------------------------------------------------------------------------------------------ | ------------------------ |
| `user_id`         | Whose chat (their login)                                                                   | a user ID                |
| `title`           | The first question, shortened to 80 characters                                             | `How long is my runway?` |
| `created_at`      | When it started                                                                            | `2026-11-30 10:42+00`    |
| `last_message_at` | The newest message; removed 12 months after it                                             | `2026-11-30 10:43+00`    |
| `hidden_at`       | When the person deleted it (stamped by the database); removed 30 days after. Empty = shown | empty                    |

### `conversation_messages`: every question and answer

Only ever added to. A message of a hidden chat is read only by its person (and staff on break-glass).

| Column       | Meaning                                                                                                | Example                           |
| ------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------- |
| `role`       | `user` (the question) or `assistant` (Nova's answer)                                                   | `assistant`                       |
| `content`    | The question, or the answer's checked text                                                             | `Cash runs out in November 2027.` |
| `answer`     | An answer's whole shape: sources, tiles, how sure, the tool calls and their runs. Empty for a question | `{"kind":"answer",…}`             |
| `fact_packs` | The fact packs an answer's tools returned, so a later question in the chat can still say them          | `[{…}]`                           |
| `run_ids`    | The saved runs an answer's numbers came from                                                           | `{run ID}`                        |

### `nova_usage`: when each question was accepted and what it cost

Kept apart from the chats, so hiding or deleting a chat never resets a person's rate limit or the company's spend this month; removed after 12 months. Read by the person (their own), the company's owner and admins, and staff on break-glass. `nova_spend_since(company, from)` adds up a company's spend in the database (the server's key only).

| Column           | Meaning                                                                                             | Example               |
| ---------------- | --------------------------------------------------------------------------------------------------- | --------------------- |
| `user_id`        | Who asked                                                                                           | a user ID             |
| `asked_at`       | When the question was accepted (the rate limit counts these)                                        | `2026-11-30 10:42+00` |
| `cost_micro_usd` | What its answer cost, in micro-dollars; filled in when done, never lowered; 0 for the free stand-in | `41000` ($0.041)      |
| `model`          | The model that answered                                                                             | `claude-sonnet-5-5`   |
| `message_id`     | The answer it paid for; emptied when the chat is removed, the cost is kept                          | a message's ID        |

## Nova's feedback and blocked drafts (S11.4.5, S11.3.4)

A founder's thumb on each of Nova's answers, and every draft Nova's number checker blocked ([wiring.md](../ai/wiring.md#6-feedback-and-blocked-drafts-s1145-s1134), S11 chunk J, 2 Dec 2026). Only the server's own key writes, for the asker or the chat's owner. Both are removed with their chat. Every write is an audit entry, never with its words. Admin and support staff see a summary without words (`nova_review_blocked`, `nova_review_feedback`, called only by the server's key for the signed-in staff member); the words only under break-glass.

### `nova_answer_feedback`: the asker's thumb on an answer

One per answer; a second thumb replaces the first. Read by the asker and staff on break-glass.

| Column       | Meaning                                                       | Example                     |
| ------------ | ------------------------------------------------------------- | --------------------------- |
| `message_id` | The answer (an `assistant` message in the asker's own chat)   | a message's ID              |
| `user_id`    | Who gave it (the chat's person)                               | a user ID                   |
| `rating`     | `up` ("This helped") or `down` ("This didn't help")           | `down`                      |
| `note`       | Optional, 1 to 500 characters                                 | `The runway looks too long` |
| `updated_at` | When the thumb or note last changed (stamped by the database) | `2026-12-02 10:01+00`       |

### `nova_checker_failures`: a draft the number checker blocked

Never shown to a founder, never changed. Read only by staff on break-glass.

| Column            | Meaning                                               | Example                        |
| ----------------- | ----------------------------------------------------- | ------------------------------ |
| `conversation_id` | The chat it was asked in                              | a chat's ID                    |
| `question`        | The founder's question (up to 4,000 characters)       | `How long is my runway?`       |
| `draft`           | The draft that was blocked (up to 20,000 characters)  | `Cash runs out in March 2031.` |
| `failures`        | The numbers the checker refused, each with its reason | `[{"text":"March 2031",…}]`    |
| `failed_count`    | How many (worked out by the database from `failures`) | `1`                            |
| `attempt`         | `1` the first draft, `2` the rewrite                  | `2`                            |
| `model`           | The model that wrote it                               | `claude-sonnet-5-5`            |
| `prompt_version`  | Nova's instructions' version                          | `nova.v3`                      |

## Stored raw only

QuickBooks invoices, bills, payments, deposits, transfers, journal entries and purchases, and Stripe coupons, disputes and credit notes, are kept in `raw_records` only. They get cleaned tables when the metric map lists a field from them ([canonical-shapes.md](canonical-shapes.md#stored-but-feeding-no-number)).
