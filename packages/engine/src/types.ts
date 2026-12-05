/**
 * The canonical (cleaned) rows the engine reads. These are the shapes described in plain English in
 * `docs/data/canonical-shapes.md`; the database tables are built from the same page.
 *
 * Conventions:
 * - Money is always an integer number of cents. There is no floating-point money anywhere.
 * - Dates are `YYYY-MM-DD` strings in UTC. Months are `YYYY-MM`.
 * - Currency is a lower-case ISO code (`usd`). Rows in any other currency are stored, flagged and left
 *   out of every sum.
 * - `id` is the canonical row ID (`qb:line:…`, `stripe:il:…`). Every result lists the IDs behind it.
 */

/** `YYYY-MM-DD`, UTC. */
export type IsoDate = string;
/** `YYYY-MM`. */
export type IsoMonth = string;

export type Source = 'quickbooks' | 'stripe';

/** Fields every canonical row carries. */
export interface CanonicalRow {
  id: string;
  company_id: string;
  source: Source;
  /** The ID the source system gave the record. */
  source_id: string;
  currency: string;
  /** Where the exact raw copy lives (`<raw file>#<source id>`). */
  raw_ref: string;
  version: number;
  /** Deletes are marked, never erased. A row with a date here is left out of every sum. */
  deleted_at: string | null;
}

export interface Company {
  company_id: string;
  name: string;
  /** The company's home currency. V1 supports `usd` only. */
  currency: string;
  /** A test company counts Stripe test-mode records; a live company ignores them. */
  is_test_company: boolean;
  /** First day the data covers. Months before it, or cut by it, are not complete months. */
  covered_from: IsoDate;
  /** The last day the data covers ("data as of"). */
  data_as_of: IsoDate;
}

export type AccountType =
  | 'Bank'
  | 'Accounts Receivable'
  | 'Other Current Asset'
  | 'Fixed Asset'
  | 'Other Asset'
  | 'Accounts Payable'
  | 'Credit Card'
  | 'Other Current Liability'
  | 'Long Term Liability'
  | 'Equity'
  | 'Income'
  | 'Cost of Goods Sold'
  | 'Expense'
  | 'Other Income'
  | 'Other Expense';

export type Classification = 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';

/**
 * How money moving against this account is treated in the cash measures:
 * - `cash`: a bank or cash account. Its balance is cash.
 * - `card`: a credit-card account. Purchases on it count when made; paying the card does not.
 * - `financing`: loans, equity, owner payouts and interest.
 * - `setup`: Opening Balance Equity. Setup entries count as nothing.
 * - `operating`: everything else.
 */
export type CashFlowClass = 'cash' | 'card' | 'financing' | 'setup' | 'investing' | 'operating';

export interface QbAccount extends CanonicalRow {
  name: string;
  /** Full name with parents, e.g. `Payroll Expenses:Wages`. */
  fully_qualified_name: string;
  account_type: AccountType;
  account_sub_type: string;
  classification: Classification;
  parent_id: string | null;
  cash_flow_class: CashFlowClass;
  /** True when this account counts as cash. */
  is_bank: boolean;
  /** True when it may be a bank account and the founder has not confirmed either way. */
  bank_needs_confirmation: boolean;
  /** Uncategorized Income, Uncategorized Expense or Ask My Accountant. */
  is_uncategorised: boolean;
  active: boolean;
}

export interface QbLedgerLine extends CanonicalRow {
  /** The QuickBooks transaction this posting belongs to. All lines of one transaction share it. */
  txn_id: string;
  txn_type: string;
  txn_date: IsoDate;
  doc_number: string | null;
  account_id: string;
  /**
   * Signed the way QuickBooks shows it in the account's own section: positive increases the account's
   * balance (money into a bank account, more expense, more income, more owed on a card or loan).
   */
  amount_cents: number;
  /** The account's running balance after this line, exactly as the ledger report gave it. */
  balance_cents: number;
  /** Position of the line inside its account section in the report (keeps same-day lines in order). */
  line_order: number;
  counterparty_id: string | null;
  memo: string | null;
  basis: 'accrual' | 'cash';
  /** An "Opening Balance" setup entry. */
  is_opening_balance: boolean;
}

export type ReportName = 'ProfitAndLoss' | 'BalanceSheet';

/** One total from QuickBooks' own reports. Used only to double-check the ledger, never to drive a number. */
export interface QbReportTotal extends CanonicalRow {
  report: ReportName;
  /** The month the total is for. A balance-sheet total is as of the month's last day. */
  month: IsoMonth;
  /**
   * `total_income`, `total_cogs`, `total_expenses`, `total_other_income`, `total_other_expenses`,
   * `net_income`, `total_bank_accounts`, or `account` (then `account_id` is set).
   */
  row_key: string;
  account_id: string | null;
  amount_cents: number;
  basis: 'accrual' | 'cash';
}

export interface Counterparty extends CanonicalRow {
  kind: 'customer' | 'vendor';
  name: string;
}

export interface StripeRow extends CanonicalRow {
  /** False for test-mode records. */
  livemode: boolean;
}

export interface StripeCustomer extends StripeRow {
  name: string;
  created_date: IsoDate;
}

export interface StripeProduct extends StripeRow {
  name: string;
}

export interface StripePrice extends StripeRow {
  product_id: string;
  unit_amount_cents: number;
  /** `recurring` or `one_time`. */
  price_type: 'recurring' | 'one_time';
  interval: 'day' | 'week' | 'month' | 'year' | null;
  interval_count: number | null;
}

export interface StripeSubscription extends StripeRow {
  customer_id: string;
  status: string;
  /** The price the subscription is on now. */
  price_id: string;
  quantity: number;
  start_date: IsoDate;
  canceled_date: IsoDate | null;
  /** The day the subscription stopped. Null while it is running. */
  ended_date: IsoDate | null;
  /** Percent off applied to the subscription today, or null. */
  discount_percent_off: number | null;
}

export interface StripeInvoice extends StripeRow {
  customer_id: string;
  subscription_id: string | null;
  number: string | null;
  /** `draft`, `open`, `paid`, `uncollectible` or `void`. */
  status: string;
  invoice_date: IsoDate;
  paid_date: IsoDate | null;
  subtotal_cents: number;
  discount_cents: number;
  tax_cents: number;
  total_cents: number;
}

export interface StripeInvoiceLine extends StripeRow {
  invoice_id: string;
  customer_id: string;
  subscription_id: string | null;
  price_id: string | null;
  product_id: string | null;
  /** `subscription` for a plan line, `invoiceitem` for anything added by hand. */
  line_type: 'subscription' | 'invoiceitem';
  /** True for a subscription line on a recurring price. Only these feed MRR. */
  is_recurring: boolean;
  proration: boolean;
  quantity: number;
  /** Before discounts, without tax. */
  amount_cents: number;
  discount_cents: number;
  /** After discounts, without tax. This is what MRR uses. */
  amount_net_cents: number;
  /** First day of the service period. */
  period_start_date: IsoDate;
  /** The day after the last day of the service period. */
  period_end_date: IsoDate;
  interval: 'day' | 'week' | 'month' | 'year' | null;
  interval_count: number | null;
}

export interface StripeCharge extends StripeRow {
  customer_id: string | null;
  invoice_id: string | null;
  amount_cents: number;
  amount_refunded_cents: number;
  /** `succeeded`, `failed` or `pending`. */
  status: string;
  charge_date: IsoDate;
  failure_code: string | null;
}

export interface StripeRefund extends StripeRow {
  charge_id: string;
  amount_cents: number;
  status: string;
  refund_date: IsoDate;
}

export interface StripePayout extends StripeRow {
  amount_cents: number;
  status: string;
  created_date: IsoDate;
  arrival_date: IsoDate;
}

export interface StripeBalanceTransaction extends StripeRow {
  /** `charge`, `refund`, `payout`, … */
  type: string;
  amount_cents: number;
  fee_cents: number;
  net_cents: number;
  created_date: IsoDate;
  available_on_date: IsoDate;
  /** The canonical ID of the charge, refund or payout this entry is for. */
  source_object_id: string | null;
  /** The payout this entry was paid out in, once known. */
  payout_id: string | null;
}

/** Links between the two sources (a Stripe payout and the bank deposit it became). */
export interface RecordLink {
  id: string;
  company_id: string;
  kind: 'stripe_payout_bank_deposit';
  stripe_payout_id: string;
  qb_txn_id: string;
}

/** Everything one engine run reads. The engine never reads anything else. */
export interface EngineInputs {
  company: Company;
  accounts: QbAccount[];
  ledgerLines: QbLedgerLine[];
  reportTotals: QbReportTotal[];
  counterparties: Counterparty[];
  stripeCustomers: StripeCustomer[];
  stripeProducts: StripeProduct[];
  stripePrices: StripePrice[];
  stripeSubscriptions: StripeSubscription[];
  stripeInvoices: StripeInvoice[];
  stripeInvoiceLines: StripeInvoiceLine[];
  stripeCharges: StripeCharge[];
  stripeRefunds: StripeRefund[];
  stripePayouts: StripePayout[];
  stripeBalanceTransactions: StripeBalanceTransaction[];
  recordLinks: RecordLink[];
}

/** The canonical file each input list is stored in (file name without `.json`). */
export const CANONICAL_FILES = {
  accounts: 'qb_accounts',
  ledgerLines: 'qb_ledger_lines',
  reportTotals: 'qb_report_totals',
  counterparties: 'counterparties',
  stripeCustomers: 'stripe_customers',
  stripeProducts: 'stripe_products',
  stripePrices: 'stripe_prices',
  stripeSubscriptions: 'stripe_subscriptions',
  stripeInvoices: 'stripe_invoices',
  stripeInvoiceLines: 'stripe_invoice_lines',
  stripeCharges: 'stripe_charges',
  stripeRefunds: 'stripe_refunds',
  stripePayouts: 'stripe_payouts',
  stripeBalanceTransactions: 'stripe_balance_transactions',
  recordLinks: 'record_links',
} as const satisfies Record<Exclude<keyof EngineInputs, 'company'>, string>;
