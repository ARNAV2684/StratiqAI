# Canonical shapes: the cleaned rows the engine reads

Back to the [data index](README.md).

"Canonical" means the cleaned copy of what QuickBooks and Stripe sent. The raw copy is stored first, exactly as received; these rows are built from it. The engine reads these rows and nothing else. The TypeScript types are in `packages/engine/src/types.ts`; the practice company's rows are in `fixtures/practice-company/canonical/`, one file per row type. The database tables (S5.2, migration `20261126142429_canonical_data.sql`) hold the same fields with the same names, keyed by (`company_id`, `id`); their plain-English meaning is in the [dictionary](dictionary.md).

## Conventions

- **Money** is a whole number of cents (`*_cents`, integer). Never a decimal.
- **Dates** (`*_date`) are `YYYY-MM-DD` in UTC. A Stripe timestamp becomes the UTC date it falls on. **Months** are `YYYY-MM`.
- **Currency** is a lower-case ISO code (`usd`, `eur`). Rows that are not `usd` are stored, and the engine leaves them out of every sum.
- **IDs.** `id` is our own row ID, built from the source ID so it is stable across syncs: `qb:account:35`, `qb:line:1304:35:1`, `stripe:il:il_…`. References between rows (`account_id`, `customer_id`, …) hold these IDs.

## Fields on every row

| Field        | Type                     | Meaning                                                                  |
| ------------ | ------------------------ | ------------------------------------------------------------------------ |
| `id`         | text                     | Our row ID (see above)                                                   |
| `company_id` | text                     | The company the row belongs to                                           |
| `source`     | `quickbooks` or `stripe` | Where it came from                                                       |
| `source_id`  | text                     | The ID the source gave it                                                |
| `currency`   | text                     | Lower-case ISO code                                                      |
| `raw_ref`    | text                     | Where the exact raw copy is (`<raw file or record>#<source id>`)         |
| `version`    | integer                  | Starts at 1; an edit at the source makes a new version                   |
| `deleted_at` | timestamp or null        | Deletes are marked, never erased. The engine skips rows with a date here |

Stripe rows also carry `livemode` (boolean): false for test-mode records.

## `company` (one object)

| Field             | Type    | Meaning                                                       |
| ----------------- | ------- | ------------------------------------------------------------- |
| `company_id`      | text    |                                                               |
| `name`            | text    |                                                               |
| `currency`        | text    | Home currency. V1: `usd`                                      |
| `is_test_company` | boolean | True: Stripe test-mode records count. False: they are ignored |
| `covered_from`    | date    | First day the data covers                                     |
| `data_as_of`      | date    | Last day the data covers                                      |

## `qb_accounts` (QuickBooks chart of accounts)

| Field                     | Type         | Meaning                                                                                                                                                                                                                                                                         |
| ------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                    | text         | The founder's own account name                                                                                                                                                                                                                                                  |
| `fully_qualified_name`    | text         | With parents: `Payroll Expenses:Wages`                                                                                                                                                                                                                                          |
| `account_type`            | text         | QuickBooks' type: `Bank`, `Accounts Receivable`, `Other Current Asset`, `Fixed Asset`, `Other Asset`, `Accounts Payable`, `Credit Card`, `Other Current Liability`, `Long Term Liability`, `Equity`, `Income`, `Cost of Goods Sold`, `Expense`, `Other Income`, `Other Expense` |
| `account_sub_type`        | text         | QuickBooks' sub-type, e.g. `Checking`, `InterestPaid`                                                                                                                                                                                                                           |
| `classification`          | text         | `Asset`, `Liability`, `Equity`, `Revenue` or `Expense`                                                                                                                                                                                                                          |
| `parent_id`               | text or null | The parent account's `id`                                                                                                                                                                                                                                                       |
| `cash_flow_class`         | text         | `cash`, `card`, `financing`, `setup`, `investing` or `operating` (rules below)                                                                                                                                                                                                  |
| `is_bank`                 | boolean      | True when the account counts as cash                                                                                                                                                                                                                                            |
| `bank_needs_confirmation` | boolean      | True when it might be a bank account and the founder has not confirmed either way                                                                                                                                                                                               |
| `is_uncategorised`        | boolean      | True for Uncategorized Income, Uncategorized Expense, Uncategorized Asset and Ask My Accountant                                                                                                                                                                                 |
| `active`                  | boolean      |                                                                                                                                                                                                                                                                                 |

**How the cleaner sets `cash_flow_class`** ([ADR-0044](../decisions/ADR-0044-d8-account-mapping.md)), first match wins:

1. `account_type = Bank` → `cash` (and `is_bank = true`).
2. `Credit Card` → `card`.
3. `Equity` with sub-type `OpeningBalanceEquity` → `setup`; any other `Equity` → `financing`.
4. `Long Term Liability` → `financing`.
5. `Other Current Liability` with sub-type `LoanPayable`, `LineOfCredit` or `NotesPayable` → `financing`.
6. Sub-type `InterestPaid` → `financing`.
7. `Fixed Asset` → `investing` (equipment, furniture, vehicles, buildings; [ADR-0102](../decisions/ADR-0102-investing-class.md)).
8. Everything else → `operating` (`Other Asset` accounts such as deposits included).

When the founder confirms that an account is (or is not) a bank account, the cleaner sets `is_bank` and `cash_flow_class` to match and clears `bank_needs_confirmation`.

## `qb_ledger_lines` (these drive the numbers)

One row per posting in QuickBooks' General Ledger report: one line of one transaction in one account.

| Field                | Type                | Meaning                                                                                                                                                                         |
| -------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `txn_id`             | text                | The QuickBooks transaction. Every line of one transaction shares it (`qb:txn:1304`)                                                                                             |
| `txn_type`           | text                | As QuickBooks names it: `Deposit`, `Check`, `Expense`, `Bill`, `Bill Payment (Check)`, `Credit Card Payment`, `Transfer`, `Journal Entry`, `Payroll Check`, …                   |
| `txn_date`           | date                | The transaction date                                                                                                                                                            |
| `doc_number`         | text or null        | The number on the document                                                                                                                                                      |
| `account_id`         | text                | The account this line posts to                                                                                                                                                  |
| `amount_cents`       | integer             | Signed the way the account's own section shows it: positive increases the account's balance (money into a bank account, more expense, more income, more owed on a card or loan) |
| `balance_cents`      | integer             | The account's running balance after this line, exactly as the report gave it                                                                                                    |
| `line_order`         | integer             | The line's position in its account's section across the whole history (keeps same-day lines in order)                                                                           |
| `counterparty_id`    | text or null        | The vendor or customer named on the line                                                                                                                                        |
| `memo`               | text or null        |                                                                                                                                                                                 |
| `basis`              | `accrual` or `cash` | The basis of the report the line came from. V1: `accrual`                                                                                                                       |
| `is_opening_balance` | boolean             | True on every line of a setup entry: a transaction with a line on an Opening Balance Equity account                                                                             |

`source_id` is `<transaction ID>:<account ID>:<n>`, where `n` counts the transaction's lines in that account, because the report gives no line IDs.

## `qb_report_totals` (double-check only)

Totals from QuickBooks' own Profit and Loss and Balance Sheet reports. They never drive a number; the engine compares the ledger with them.

| Field          | Type                              | Meaning                                                                                                                                         |
| -------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `report`       | `ProfitAndLoss` or `BalanceSheet` |                                                                                                                                                 |
| `month`        | month                             | The month the total is for; a balance-sheet total is as of its last day                                                                         |
| `row_key`      | text                              | `total_income`, `total_cogs`, `total_expenses`, `total_other_income`, `total_other_expenses`, `net_income`, `total_bank_accounts`, or `account` |
| `account_id`   | text or null                      | Set when `row_key = account`                                                                                                                    |
| `amount_cents` | integer                           |                                                                                                                                                 |
| `basis`        | `accrual` or `cash`               |                                                                                                                                                 |

## `counterparties`

| Field  | Type                   | Meaning |
| ------ | ---------------------- | ------- |
| `kind` | `customer` or `vendor` |         |
| `name` | text                   |         |

## Stripe rows

**`stripe_customers`**: `name` (text), `created_date` (date).

**`stripe_products`**: `name` (text).

**`stripe_prices`**: `product_id`, `unit_amount_cents`, `price_type` (`recurring` or `one_time`), `interval` (`day`, `week`, `month`, `year` or null), `interval_count` (integer or null).

**`stripe_subscriptions`**

| Field                  | Type           | Meaning                                                                                     |
| ---------------------- | -------------- | ------------------------------------------------------------------------------------------- |
| `customer_id`          | text           |                                                                                             |
| `status`               | text           | Stripe's status word. Our MRR does not use it; the comparison with Stripe's own figure does |
| `price_id`             | text           | The price the subscription is on now (first item)                                           |
| `quantity`             | integer        |                                                                                             |
| `start_date`           | date           | `start_date`                                                                                |
| `canceled_date`        | date or null   | `canceled_at`                                                                               |
| `ended_date`           | date or null   | `ended_at`: the day it stopped                                                              |
| `discount_percent_off` | number or null | A percent discount on the subscription today                                                |

**`stripe_invoices`**

| Field                                                          | Type                            | Meaning                                            |
| -------------------------------------------------------------- | ------------------------------- | -------------------------------------------------- |
| `customer_id`, `subscription_id`                               | text (subscription may be null) |                                                    |
| `number`                                                       | text or null                    |                                                    |
| `status`                                                       | text                            | `draft`, `open`, `paid`, `uncollectible` or `void` |
| `invoice_date`                                                 | date                            | `created`                                          |
| `paid_date`                                                    | date or null                    | `status_transitions.paid_at`                       |
| `subtotal_cents`, `discount_cents`, `tax_cents`, `total_cents` | integer                         |                                                    |

**`stripe_invoice_lines`** (these drive MRR)

| Field                                       | Type                            | Meaning                                                                    |
| ------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------- |
| `invoice_id`, `customer_id`                 | text                            |                                                                            |
| `subscription_id`, `price_id`, `product_id` | text or null                    | Null on a one-off line                                                     |
| `line_type`                                 | `subscription` or `invoiceitem` |                                                                            |
| `is_recurring`                              | boolean                         | True for a `subscription` line on a `recurring` price. Only these feed MRR |
| `proration`                                 | boolean                         |                                                                            |
| `quantity`                                  | integer                         |                                                                            |
| `amount_cents`                              | integer                         | Before discounts, without tax                                              |
| `discount_cents`                            | integer                         | Sum of the line's `discount_amounts`                                       |
| `amount_net_cents`                          | integer                         | `amount_cents − discount_cents`. This is what MRR uses                     |
| `period_start_date`                         | date                            | First day of the service period                                            |
| `period_end_date`                           | date                            | The day after its last day                                                 |
| `interval`, `interval_count`                | as on the price                 | Copied from the line's price at invoice time                               |

**`stripe_charges`**: `customer_id`, `invoice_id`, `amount_cents`, `amount_refunded_cents`, `status` (`succeeded`, `failed`, `pending`), `charge_date`, `failure_code`.

**`stripe_refunds`**: `charge_id`, `amount_cents`, `status`, `refund_date`.

**`stripe_payouts`**: `amount_cents`, `status`, `created_date`, `arrival_date`.

**`stripe_balance_transactions`**: `type` (`charge`, `refund`, `payout`, …), `amount_cents`, `fee_cents`, `net_cents`, `created_date`, `available_on_date`, `source_object_id` (the charge, refund or payout it is for), `payout_id` (the payout it was paid out in, or null). Always in the settlement currency.

## `record_links`

A link between the two sources. V1 has one kind: `stripe_payout_bank_deposit`, with `stripe_payout_id` and `qb_txn_id`.

## Stored but feeding no number

Invoices, bills, payments and the other QuickBooks entities are stored raw (owner's Q1) and have no canonical shape here until the metric map lists a field from them. Stripe collections, refunds and fees are supporting figures only ([ADR-0047](../decisions/ADR-0047-map-only-metrics-in-or-out.md)).
