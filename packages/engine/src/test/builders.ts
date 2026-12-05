/** Test helpers: tiny hand-made companies, so each rule can be shown on a few rows. */
import type {
  Classification,
  AccountType,
  CashFlowClass,
  Counterparty,
  EngineInputs,
  QbAccount,
  QbLedgerLine,
  StripeInvoice,
  StripeInvoiceLine,
  StripeRefund,
  StripeSubscription,
} from '../types';

const base = (source: 'quickbooks' | 'stripe', id: string) => ({
  id,
  company_id: 'test-co',
  source,
  source_id: id,
  currency: 'usd',
  raw_ref: `test#${id}`,
  version: 1,
  deleted_at: null,
});

/** A QuickBooks name: `counterparty('qb:customer:42', 'customer', 'Bayview Members')`. */
export function counterparty(id: string, kind: Counterparty['kind'], name: string): Counterparty {
  return { ...base('quickbooks', id), kind, name };
}

/** Dollars to whole cents, a half cent rounded away from zero (as the engine rounds). */
export function dollarsToCents(dollars: number): number {
  return Math.sign(dollars) * Math.round(Math.abs(dollars) * 100);
}

const CLASS: Record<string, [Classification, CashFlowClass]> = {
  Bank: ['Asset', 'cash'],
  'Credit Card': ['Liability', 'card'],
  'Long Term Liability': ['Liability', 'financing'],
  Equity: ['Equity', 'financing'],
  Income: ['Revenue', 'operating'],
  'Other Income': ['Revenue', 'operating'],
  'Cost of Goods Sold': ['Expense', 'operating'],
  Expense: ['Expense', 'operating'],
  'Other Expense': ['Expense', 'operating'],
  'Fixed Asset': ['Asset', 'investing'],
  'Accounts Payable': ['Liability', 'operating'],
};

export function account(name: string, type: AccountType, overrides: Partial<QbAccount> = {}): QbAccount {
  const [classification, cashFlowClass] = CLASS[type] ?? ['Asset', 'operating'];
  return {
    ...base('quickbooks', `qb:account:${name}`),
    name,
    fully_qualified_name: name,
    account_type: type,
    account_sub_type: '',
    classification,
    parent_id: null,
    cash_flow_class: cashFlowClass,
    is_bank: type === 'Bank',
    bank_needs_confirmation: false,
    is_uncategorised: false,
    active: true,
    ...overrides,
  };
}

/** The accounts most tests need. */
export const ACCOUNTS: QbAccount[] = [
  account('checking', 'Bank'),
  account('savings', 'Bank'),
  account('card', 'Credit Card'),
  account('loan', 'Long Term Liability'),
  account('equity', 'Equity'),
  account('opening', 'Equity', { cash_flow_class: 'setup' }),
  account('sales', 'Income'),
  account('interest-earned', 'Other Income'),
  account('hosting', 'Cost of Goods Sold'),
  account('fees', 'Cost of Goods Sold'),
  account('rent', 'Expense'),
  account('ads', 'Expense'),
  account('interest-paid', 'Expense', { cash_flow_class: 'financing' }),
  account('uncategorised', 'Expense', { is_uncategorised: true }),
  account('penalties', 'Other Expense'),
  account('equipment', 'Fixed Asset'),
  account('payables', 'Accounts Payable'),
];

/**
 * A ledger writer that keeps each account's running balance, like the QuickBooks report does.
 * `post('2026-01-05', { checking: -100, rent: 100 }, 'vendor-a')` adds one balanced transaction.
 * Amounts are in dollars for readability and stored in cents.
 */
export function ledger(accounts: QbAccount[] = ACCOUNTS) {
  const lines: QbLedgerLine[] = [];
  const balances = new Map<string, number>();
  const orders = new Map<string, number>();
  let txnCount = 0;
  const post = (
    date: string,
    amounts: Record<string, number>,
    counterparty: string | null = null,
    overrides: Partial<QbLedgerLine> = {},
  ): string => {
    txnCount += 1;
    const txnId = `qb:txn:${1000 + txnCount}`;
    for (const [name, dollars] of Object.entries(amounts)) {
      const acc = accounts.find((a) => a.name === name);
      if (!acc) throw new Error(`No test account "${name}"`);
      const cents = dollarsToCents(dollars);
      const currency = overrides.currency ?? 'usd';
      const balance = (balances.get(acc.id) ?? 0) + (currency === 'usd' ? cents : 0);
      balances.set(acc.id, balance);
      const order = (orders.get(acc.id) ?? 0) + 1;
      orders.set(acc.id, order);
      lines.push({
        ...base('quickbooks', `qb:line:${1000 + txnCount}:${name}`),
        txn_id: txnId,
        txn_type: 'Expense',
        txn_date: date,
        doc_number: null,
        account_id: acc.id,
        amount_cents: cents,
        balance_cents: balance,
        line_order: order,
        counterparty_id: counterparty,
        memo: null,
        basis: 'accrual',
        is_opening_balance: false,
        ...overrides,
      });
    }
    return txnId;
  };
  return { lines, post };
}

export function subscription(
  id: string,
  customer: string,
  start: string,
  overrides: Partial<StripeSubscription> = {},
): StripeSubscription {
  return {
    ...base('stripe', `stripe:subscription:${id}`),
    livemode: true,
    customer_id: `stripe:customer:${customer}`,
    status: 'active',
    price_id: 'stripe:price:monthly',
    quantity: 1,
    start_date: start,
    canceled_date: null,
    ended_date: null,
    discount_percent_off: null,
    ...overrides,
  };
}

/** One invoice with one line. Returns both rows. */
export function invoiceWithLine(
  id: string,
  sub: StripeSubscription | null,
  customer: string,
  date: string,
  line: Partial<StripeInvoiceLine> & {
    amount_net_cents: number;
    period_start_date: string;
    period_end_date: string;
  },
  invoiceOverrides: Partial<StripeInvoice> = {},
): { invoice: StripeInvoice; line: StripeInvoiceLine } {
  const invoice: StripeInvoice = {
    ...base('stripe', `stripe:invoice:${id}`),
    livemode: true,
    customer_id: `stripe:customer:${customer}`,
    subscription_id: sub?.id ?? null,
    number: id,
    status: 'paid',
    invoice_date: date,
    paid_date: date,
    subtotal_cents: line.amount_cents ?? line.amount_net_cents,
    discount_cents: line.discount_cents ?? 0,
    tax_cents: 0,
    total_cents: line.amount_net_cents,
    ...invoiceOverrides,
  };
  return {
    invoice,
    line: {
      ...base('stripe', `stripe:il:${id}`),
      livemode: true,
      invoice_id: invoice.id,
      customer_id: invoice.customer_id,
      subscription_id: sub?.id ?? null,
      price_id: 'stripe:price:monthly',
      product_id: 'stripe:product:plan',
      line_type: 'subscription',
      is_recurring: true,
      proration: false,
      quantity: 1,
      amount_cents: line.amount_net_cents,
      discount_cents: 0,
      interval: 'month',
      interval_count: 1,
      ...line,
    },
  };
}

/** A Stripe refund of `dollars` on `date` (succeeded, live mode, USD unless overridden). */
export function refund(
  id: string,
  date: string,
  dollars: number,
  overrides: Partial<StripeRefund> = {},
): StripeRefund {
  return {
    ...base('stripe', `stripe:refund:${id}`),
    livemode: true,
    charge_id: `stripe:charge:ch_${id}`,
    amount_cents: dollarsToCents(dollars),
    status: 'succeeded',
    refund_date: date,
    ...overrides,
  };
}

export function inputs(parts: Partial<EngineInputs> = {}): EngineInputs {
  return {
    company: {
      company_id: 'test-co',
      name: 'Test Co',
      currency: 'usd',
      is_test_company: false,
      covered_from: '2026-01-01',
      data_as_of: '2026-06-30',
    },
    accounts: ACCOUNTS,
    ledgerLines: [],
    reportTotals: [],
    counterparties: [],
    stripeCustomers: [],
    stripeProducts: [],
    stripePrices: [],
    stripeSubscriptions: [],
    stripeInvoices: [],
    stripeInvoiceLines: [],
    stripeCharges: [],
    stripeRefunds: [],
    stripePayouts: [],
    stripeBalanceTransactions: [],
    recordLinks: [],
    ...parts,
  };
}
