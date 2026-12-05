// S5.4.2 / S5.4.3 / S5.5.1 · The practice company, generated.
//
// One fictional US SaaS company, "Fernhollow Software, Inc.": 24 complete months (Nov 2024 – Oct 2026)
// plus a partial November 2026 (data as of 19 Nov 2026). The script writes three views of the same
// company under fixtures/practice-company/:
//
//   stripe/      objects in the shape of Stripe's API
//   quickbooks/  responses in the shape of Intuit's QuickBooks Online API
//   canonical/   the cleaned rows the engine reads (see docs/data/canonical-shapes.md)
//
// It is deterministic: a fixed seed, no clock, no randomness beyond the seeded generator. Running it
// twice writes byte-identical files (a test proves it). Per spike S0.5.3 these are fixture generators,
// not sandbox writers: Stripe cannot hold back-dated history.
//
// Run: pnpm fixtures:generate
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT_DIR = join(ROOT, 'fixtures', 'practice-company');

export const COMPANY_ID = 'practice-company';
export const COMPANY_NAME = 'Fernhollow Software, Inc.';
export const AS_OF = '2026-11-19';
export const COVERED_FROM = '2024-11-01';
const FIRST_MONTH = '2024-11';
const LAST_MONTH = '2026-11'; // partial
const REPORT_TIME = '2026-11-19T22:00:00-08:00';

// ---------------------------------------------------------------- helpers

/** mulberry32: a small seeded generator. The only source of variation in this file. */
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEED = 20261119;
// Reset at the start of every generate() call, so each call gives the same files.
let random = makeRandom(SEED);
/** A whole number of dollars between lo and hi, returned in cents. */
const dollarsBetween = (lo, hi) => (lo + Math.floor(random() * (hi - lo + 1))) * 100;
/** An amount in cents between lo and hi dollars, with odd cents. */
const centsBetween = (lo, hi) => lo * 100 + Math.floor(random() * ((hi - lo) * 100 + 1));

const pad = (n, w = 2) => String(n).padStart(w, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const monthOf = (date) => date.slice(0, 7);
const partsOf = (month) => [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
const daysIn = (month) => {
  const [y, m] = partsOf(month);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
const lastDay = (month) => `${month}-${pad(daysIn(month))}`;
const addMonths = (month, k) => {
  const [y, m] = partsOf(month);
  const t = y * 12 + (m - 1) + k;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
};
const addDays = (date, k) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + k);
  return d.toISOString().slice(0, 10);
};
const unix = (date, h = 0, mi = 0) => Date.UTC(...dateParts(date), h, mi, 0) / 1000;
function dateParts(date) {
  return [Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))];
}
const monthsBetween = (from, to) => {
  const out = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
};
const MONTHS = monthsBetween(FIRST_MONTH, LAST_MONTH);
const money = (cents) => (cents / 100).toFixed(2);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const roundHalfAway = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));

// ---------------------------------------------------------------- Stripe model

const PRODUCTS = {
  starter: {
    id: 'prod_PCStarter0001',
    name: 'Starter',
    price: 'price_PCStarter0001',
    amount: 90000,
    interval: 'month',
  },
  growth: {
    id: 'prod_PCGrowth00001',
    name: 'Growth',
    price: 'price_PCGrowth00001',
    amount: 180000,
    interval: 'month',
  },
  scale: {
    id: 'prod_PCScale000001',
    name: 'Scale',
    price: 'price_PCScale000001',
    amount: 350000,
    interval: 'month',
  },
  annual: {
    id: 'prod_PCAnnualGrow1',
    name: 'Annual Growth',
    price: 'price_PCAnnualGrow1',
    amount: 1440000,
    interval: 'year',
  },
};
const COUPON = { id: 'LAUNCH20', percent_off: 20, duration_in_months: 3 };
const BILLING_DAY = 16;

/** Each customer's plan history. `from` is the month of the first invoice on that plan. */
const CUSTOMERS = [
  { n: 1, name: 'Keystone Ops', plans: [['2024-11', 'starter']] },
  { n: 2, name: 'Harbor Climate', plans: [['2024-12', 'starter']] },
  {
    n: 3,
    name: 'Granite Fintech',
    plans: [
      ['2025-01', 'starter'],
      ['2025-09', 'growth'],
    ],
  },
  {
    n: 4,
    name: 'Lumen Education',
    plans: [
      ['2025-03', 'growth'],
      ['2025-11', 'annual'],
    ],
  },
  {
    n: 5,
    name: 'Delta Commerce',
    plans: [['2025-04', 'growth']],
    couponMonths: ['2025-04', '2025-05', '2025-06'],
  },
  {
    n: 6,
    name: 'Atlas Robotics',
    plans: [
      ['2025-05', 'starter'],
      ['2026-02', 'growth'],
    ],
  },
  { n: 7, name: 'Evergreen Labs', plans: [['2025-06', 'starter']] },
  { n: 8, name: 'Cobalt Security', plans: [['2025-07', 'growth']], cancelled: '2026-11-16' },
  { n: 9, name: 'Juniper Bio', plans: [['2025-08', 'scale']], setupFee: 250000 },
  { n: 10, name: 'Ion Analytics', plans: [['2025-10', 'growth']], cancelled: '2026-11-16' },
  {
    n: 11,
    name: 'Forge Mobility',
    plans: [
      ['2025-12', 'growth'],
      ['2026-04', 'scale'],
    ],
  },
  { n: 12, name: 'Beacon Health AI', plans: [['2026-03', 'starter']] },
];
const HARBOR_FAILED_MONTH = '2026-05'; // first charge fails on the 16th, a retry succeeds on the 24th
const DELTA_REFUND = { date: '2026-04-22', amount: 50000 };
const EUR_INVOICE = { customer: 7, date: '2026-02-10', amountEur: 100000, usdAmount: 108000, rate: 1.08 };

const cusId = (n) => `cus_PC${pad(n, 12)}`;
const subId = (n) => `sub_PC${pad(n, 12)}`;
const siId = (n) => `si_PC${pad(n, 12)}`;
const stripeFee = (amount) => roundHalfAway(amount * 0.034) + 30;

function planIn(customer, month) {
  let plan = null;
  for (const [from, key] of customer.plans) if (from <= month) plan = key;
  return plan;
}

function buildStripe() {
  const invoices = [];
  const charges = [];
  const refunds = [];
  const balanceTransactions = [];
  let invoiceSeq = 0;
  let chargeSeq = 0;
  let btSeq = 0;
  let lineSeq = 0;

  const priceObject = (key) => {
    const p = PRODUCTS[key];
    return {
      id: p.price,
      object: 'price',
      active: true,
      billing_scheme: 'per_unit',
      created: unix('2024-11-01', 8),
      currency: 'usd',
      livemode: false,
      nickname: p.name,
      product: p.id,
      recurring: { interval: p.interval, interval_count: 1, usage_type: 'licensed' },
      type: 'recurring',
      unit_amount: p.amount,
    };
  };

  const addCharge = ({
    customer,
    invoice,
    amount,
    currency,
    date,
    hour,
    minute,
    failed,
    usdAmount,
    rate,
  }) => {
    chargeSeq += 1;
    const id = `ch_PC${pad(chargeSeq, 12)}`;
    let bt = null;
    if (!failed) {
      btSeq += 1;
      const settled = usdAmount ?? amount;
      const fee = stripeFee(settled);
      bt = {
        id: `txn_PC${pad(btSeq, 12)}`,
        object: 'balance_transaction',
        amount: settled,
        available_on: unix(addDays(date, 4)),
        created: unix(date, hour, minute),
        currency: 'usd',
        description: invoice ? `Payment for invoice ${invoice.number}` : 'Payment',
        exchange_rate: rate ?? null,
        fee,
        fee_details: [
          { amount: fee, currency: 'usd', description: 'Stripe processing fees', type: 'stripe_fee' },
        ],
        net: settled - fee,
        reporting_category: 'charge',
        source: id,
        status: 'available',
        type: 'charge',
      };
      balanceTransactions.push(bt);
    }
    const charge = {
      id,
      object: 'charge',
      amount,
      amount_captured: failed ? 0 : amount,
      amount_refunded: 0,
      balance_transaction: bt ? bt.id : null,
      captured: !failed,
      created: unix(date, hour, minute),
      currency,
      customer: cusId(customer.n),
      description: invoice ? `Payment for invoice ${invoice.number}` : null,
      failure_code: failed ? 'card_declined' : null,
      failure_message: failed ? 'Your card was declined.' : null,
      invoice: invoice ? invoice.id : null,
      livemode: false,
      paid: !failed,
      refunded: false,
      status: failed ? 'failed' : 'succeeded',
    };
    charges.push(charge);
    return charge;
  };

  const addInvoice = ({
    customer,
    date,
    lines,
    currency = 'usd',
    subscription,
    payDate,
    failedFirst,
    usdAmount,
    rate,
  }) => {
    invoiceSeq += 1;
    const id = `in_PC${pad(invoiceSeq, 12)}`;
    const number = `FERN-${pad(customer.n, 3)}-${pad(invoices.filter((i) => i.customer === cusId(customer.n)).length + 1, 4)}`;
    const subtotal = sum(lines.map((l) => l.amount));
    const discount = sum(lines.map((l) => sum(l.discount_amounts.map((d) => d.amount))));
    const total = subtotal - discount;
    const invoice = {
      id,
      object: 'invoice',
      amount_due: total,
      amount_paid: total,
      amount_remaining: 0,
      billing_reason: subscription ? 'subscription_cycle' : 'manual',
      collection_method: 'charge_automatically',
      created: unix(date, 9, customer.n),
      currency,
      customer: cusId(customer.n),
      customer_name: customer.name,
      discount: null,
      lines: {
        object: 'list',
        data: lines,
        has_more: false,
        total_count: lines.length,
        url: `/v1/invoices/${id}/lines`,
      },
      livemode: false,
      number,
      paid: true,
      period_end: unix(date),
      period_start: unix(date),
      status: 'paid',
      status_transitions: {
        finalized_at: unix(date, 9, customer.n),
        paid_at: unix(payDate ?? date, 10, customer.n),
        voided_at: null,
      },
      subscription: subscription ?? null,
      subtotal,
      tax: null,
      total,
      total_discount_amounts: lines.flatMap((l) => l.discount_amounts),
    };
    invoices.push(invoice);
    if (failedFirst)
      addCharge({
        customer,
        invoice,
        amount: total,
        currency,
        date,
        hour: 10,
        minute: customer.n,
        failed: true,
      });
    const charge = addCharge({
      customer,
      invoice,
      amount: total,
      currency,
      date: payDate ?? date,
      hour: 10,
      minute: customer.n,
      usdAmount,
      rate,
    });
    invoice.charge = charge.id;
    return invoice;
  };

  const subscriptionLine = (customer, key, month, discounted) => {
    lineSeq += 1;
    const p = PRODUCTS[key];
    const start = `${month}-${pad(BILLING_DAY)}`;
    const end = `${addMonths(month, p.interval === 'year' ? 12 : 1)}-${pad(BILLING_DAY)}`;
    return {
      id: `il_PC${pad(lineSeq, 12)}`,
      object: 'line_item',
      amount: p.amount,
      currency: 'usd',
      description: `1 × ${p.name} (at $${money(p.amount)} / ${p.interval})`,
      discount_amounts: discounted
        ? [
            {
              amount: roundHalfAway((p.amount * COUPON.percent_off) / 100),
              discount: `di_PC${pad(customer.n, 12)}`,
            },
          ]
        : [],
      discountable: true,
      livemode: false,
      period: { start: unix(start), end: unix(end) },
      price: priceObject(key),
      proration: false,
      quantity: 1,
      subscription: subId(customer.n),
      subscription_item: siId(customer.n),
      type: 'subscription',
    };
  };

  for (const month of MONTHS) {
    const date = `${month}-${pad(BILLING_DAY)}`;
    if (date > AS_OF) continue;
    for (const customer of CUSTOMERS) {
      const key = planIn(customer, month);
      if (!key) continue;
      // An annual plan is invoiced once a year, in the month it started.
      if (key === 'annual') {
        const annualStart = customer.plans.find(([, k]) => k === 'annual')[0];
        if (month.slice(5) !== annualStart.slice(5)) continue;
      }
      const lines = [subscriptionLine(customer, key, month, customer.couponMonths?.includes(month))];
      const firstMonth = customer.plans[0][0];
      if (customer.setupFee && month === firstMonth) {
        lineSeq += 1;
        lines.push({
          id: `il_PC${pad(lineSeq, 12)}`,
          object: 'line_item',
          amount: customer.setupFee,
          currency: 'usd',
          description: 'Onboarding and setup (one-time)',
          discount_amounts: [],
          discountable: false,
          livemode: false,
          period: { start: unix(date), end: unix(date) },
          price: null,
          proration: false,
          quantity: 1,
          subscription: null,
          subscription_item: null,
          type: 'invoiceitem',
        });
      }
      const failed = customer.n === 2 && month === HARBOR_FAILED_MONTH;
      addInvoice({
        customer,
        date,
        lines,
        subscription: subId(customer.n),
        payDate: failed ? `${month}-24` : undefined,
        failedFirst: failed,
      });
    }
    // The one invoice in euros: a one-off workshop, not linked to a subscription.
    if (month === monthOf(EUR_INVOICE.date)) {
      const customer = CUSTOMERS.find((c) => c.n === EUR_INVOICE.customer);
      lineSeq += 1;
      addInvoice({
        customer,
        date: EUR_INVOICE.date,
        currency: 'eur',
        usdAmount: EUR_INVOICE.usdAmount,
        rate: EUR_INVOICE.rate,
        lines: [
          {
            id: `il_PC${pad(lineSeq, 12)}`,
            object: 'line_item',
            amount: EUR_INVOICE.amountEur,
            currency: 'eur',
            description: 'Data workshop, Lisbon (one-time, billed in euros)',
            discount_amounts: [],
            discountable: false,
            livemode: false,
            period: { start: unix(EUR_INVOICE.date), end: unix(EUR_INVOICE.date) },
            price: null,
            proration: false,
            quantity: 1,
            subscription: null,
            subscription_item: null,
            type: 'invoiceitem',
          },
        ],
      });
    }
  }

  // The refund: Delta Commerce, $500 back on its April 2026 payment.
  {
    const invoice = invoices.find(
      (i) =>
        i.customer === cusId(5) &&
        monthOf(new Date(i.created * 1000).toISOString()) === monthOf(DELTA_REFUND.date),
    );
    const charge = charges.find((c) => c.id === invoice.charge);
    charge.amount_refunded = DELTA_REFUND.amount;
    btSeq += 1;
    const bt = {
      id: `txn_PC${pad(btSeq, 12)}`,
      object: 'balance_transaction',
      amount: -DELTA_REFUND.amount,
      available_on: unix(DELTA_REFUND.date),
      created: unix(DELTA_REFUND.date, 14, 30),
      currency: 'usd',
      description: `REFUND FOR PAYMENT (${invoice.number})`,
      exchange_rate: null,
      fee: 0,
      fee_details: [],
      net: -DELTA_REFUND.amount,
      reporting_category: 'refund',
      source: 're_PC000000000001',
      status: 'available',
      type: 'refund',
    };
    balanceTransactions.push(bt);
    refunds.push({
      id: 're_PC000000000001',
      object: 'refund',
      amount: DELTA_REFUND.amount,
      balance_transaction: bt.id,
      charge: charge.id,
      created: unix(DELTA_REFUND.date, 14, 30),
      currency: 'usd',
      livemode: false,
      reason: 'requested_by_customer',
      status: 'succeeded',
    });
  }

  // Payouts: everything that has become available is paid out the day it becomes available and
  // arrives in the bank the next day.
  const payouts = [];
  const paidOut = new Set();
  const payoutDates = [
    ...new Set(
      balanceTransactions
        .filter((b) => b.type === 'charge')
        .map((b) => new Date(b.available_on * 1000).toISOString().slice(0, 10)),
    ),
  ].sort();
  let payoutSeq = 0;
  const payoutEntries = [];
  for (const date of payoutDates) {
    if (addDays(date, 1) > AS_OF) continue;
    const included = balanceTransactions.filter((b) => !paidOut.has(b.id) && b.available_on <= unix(date));
    included.forEach((b) => paidOut.add(b.id));
    payoutSeq += 1;
    btSeq += 1;
    const amount = sum(included.map((b) => b.net));
    const id = `po_PC${pad(payoutSeq, 12)}`;
    const bt = {
      id: `txn_PC${pad(btSeq, 12)}`,
      object: 'balance_transaction',
      amount: -amount,
      available_on: unix(date),
      created: unix(date, 2),
      currency: 'usd',
      description: 'STRIPE PAYOUT',
      exchange_rate: null,
      fee: 0,
      fee_details: [],
      net: -amount,
      reporting_category: 'payout',
      source: id,
      status: 'available',
      type: 'payout',
    };
    payoutEntries.push(bt);
    payouts.push({
      id,
      object: 'payout',
      amount,
      arrival_date: unix(addDays(date, 1)),
      automatic: true,
      balance_transaction: bt.id,
      created: unix(date, 2),
      currency: 'usd',
      description: 'STRIPE PAYOUT',
      livemode: false,
      method: 'standard',
      statement_descriptor: 'FERNHOLLOW',
      status: 'paid',
      type: 'bank_account',
      // Not a Stripe field: the balance transactions this payout paid out. The live API gives the
      // same list from GET /v1/balance_transactions?payout=po_…; it is kept here so fixtures need no server.
      metadata: { balance_transactions: included.map((b) => b.id).join(',') },
    });
  }
  balanceTransactions.push(...payoutEntries);

  const customers = CUSTOMERS.map((c) => ({
    id: cusId(c.n),
    object: 'customer',
    balance: 0,
    created: unix(`${c.plans[0][0]}-${pad(BILLING_DAY)}`, 8, c.n),
    currency: 'usd',
    delinquent: false,
    description: null,
    email: null,
    livemode: false,
    name: c.name,
  }));
  const products = Object.values(PRODUCTS).map((p) => ({
    id: p.id,
    object: 'product',
    active: true,
    created: unix('2024-11-01', 8),
    default_price: p.price,
    livemode: false,
    name: p.name,
    type: 'service',
  }));
  // One-off invoice items (the setup fee, the workshop) carry no price or product, as Stripe allows.
  const prices = Object.keys(PRODUCTS).map(priceObject);
  const coupons = [
    {
      id: COUPON.id,
      object: 'coupon',
      amount_off: null,
      created: unix('2025-04-01', 8),
      currency: null,
      duration: 'repeating',
      duration_in_months: COUPON.duration_in_months,
      livemode: false,
      name: 'Launch offer: 20% off for 3 months',
      percent_off: COUPON.percent_off,
      times_redeemed: 1,
      valid: false,
    },
  ];
  const subscriptions = CUSTOMERS.map((c) => {
    const key = c.plans[c.plans.length - 1][1];
    const start = `${c.plans[0][0]}-${pad(BILLING_DAY)}`;
    // The current period: the last invoiced period on or before the as-of date.
    const lastLine = invoices
      .filter((i) => i.subscription === subId(c.n))
      .flatMap((i) => i.lines.data)
      .filter((l) => l.type === 'subscription')
      .at(-1);
    return {
      id: subId(c.n),
      object: 'subscription',
      cancel_at_period_end: false,
      canceled_at: c.cancelled ? unix(c.cancelled, 15, c.n) : null,
      collection_method: 'charge_automatically',
      created: unix(start, 8, c.n),
      currency: 'usd',
      current_period_end: lastLine.period.end,
      current_period_start: lastLine.period.start,
      customer: cusId(c.n),
      discount: null,
      ended_at: c.cancelled ? unix(c.cancelled, 15, c.n) : null,
      items: {
        object: 'list',
        data: [
          {
            id: siId(c.n),
            object: 'subscription_item',
            price: priceObject(key),
            quantity: 1,
            subscription: subId(c.n),
          },
        ],
        has_more: false,
      },
      livemode: false,
      start_date: unix(start, 8, c.n),
      status: c.cancelled ? 'canceled' : 'active',
    };
  });

  return {
    customers,
    products,
    prices,
    coupons,
    subscriptions,
    invoices,
    charges,
    refunds,
    payouts,
    balanceTransactions,
  };
}

// ---------------------------------------------------------------- QuickBooks model

/** [id, name, type, subtype, classification, parent id] */
const ACCOUNTS = [
  [35, 'Checking (Operating)', 'Bank', 'Checking', 'Asset', null],
  [36, 'Savings (Reserve)', 'Bank', 'Savings', 'Asset', null],
  [84, 'Accounts Receivable (A/R)', 'Accounts Receivable', 'AccountsReceivable', 'Asset', null],
  [40, 'Computer Equipment', 'Fixed Asset', 'MachineryAndEquipment', 'Asset', null],
  [41, 'Security Deposits', 'Other Asset', 'SecurityDeposits', 'Asset', null],
  [33, 'Accounts Payable (A/P)', 'Accounts Payable', 'AccountsPayable', 'Liability', null],
  [42, 'Company Card', 'Credit Card', 'CreditCard', 'Liability', null],
  [50, 'Term Loan', 'Long Term Liability', 'NotesPayable', 'Liability', null],
  [60, 'Opening Balance Equity', 'Equity', 'OpeningBalanceEquity', 'Equity', null],
  [61, 'Preferred Stock', 'Equity', 'PreferredStock', 'Equity', null],
  [62, 'Owner Distributions', 'Equity', 'PartnerDistributions', 'Equity', null],
  [63, 'Retained Earnings', 'Equity', 'RetainedEarnings', 'Equity', null],
  [70, 'Subscription Revenue', 'Income', 'SalesOfProductIncome', 'Revenue', null],
  [71, 'Services Revenue', 'Income', 'ServiceFeeIncome', 'Revenue', null],
  [72, 'Refunds & Allowances', 'Income', 'DiscountsRefundsGiven', 'Revenue', null],
  [73, 'Uncategorized Income', 'Income', 'OtherPrimaryIncome', 'Revenue', null],
  [80, 'Hosting & Infrastructure', 'Cost of Goods Sold', 'SuppliesMaterialsCogs', 'Expense', null],
  [81, 'Payment Processing Fees', 'Cost of Goods Sold', 'OtherCostsOfServiceCos', 'Expense', null],
  [90, 'Payroll Expenses', 'Expense', 'PayrollExpenses', 'Expense', null],
  [91, 'Wages', 'Expense', 'PayrollExpenses', 'Expense', 90],
  [92, 'Payroll Taxes', 'Expense', 'PayrollExpenses', 'Expense', 90],
  [93, 'Rent & Office', 'Expense', 'RentOrLeaseOfBuildings', 'Expense', null],
  [94, 'Software & Subscriptions', 'Expense', 'OfficeGeneralAdministrativeExpenses', 'Expense', null],
  [95, 'Advertising & Marketing', 'Expense', 'AdvertisingPromotional', 'Expense', null],
  [96, 'Contractors', 'Expense', 'CostOfLabor', 'Expense', null],
  [97, 'Legal & Professional Fees', 'Expense', 'LegalProfessionalFees', 'Expense', null],
  [98, 'Insurance', 'Expense', 'Insurance', 'Expense', null],
  [99, 'Travel & Meals', 'Expense', 'Travel', 'Expense', null],
  [100, 'Interest Paid', 'Expense', 'InterestPaid', 'Expense', null],
  [101, 'Uncategorized Expense', 'Expense', 'OtherMiscellaneousServiceCost', 'Expense', null],
  [102, 'Bank Charges', 'Expense', 'BankCharges', 'Expense', null],
  [110, 'Interest Earned', 'Other Income', 'InterestEarned', 'Revenue', null],
  [111, 'Penalties & Settlements', 'Other Expense', 'PenaltiesSettlements', 'Expense', null],
];
const A = Object.fromEntries(
  ACCOUNTS.map((a) => [
    a[0],
    { id: a[0], name: a[1], type: a[2], subType: a[3], classification: a[4], parent: a[5] },
  ]),
);
const fqn = (a) => (a.parent ? `${A[a.parent].name}:${a.name}` : a.name);
const isDebitNatural = (a) => a.classification === 'Asset' || a.classification === 'Expense';

const VENDORS = [
  [201, 'Deskloft Coworking'],
  [202, 'Harlan Street Properties'],
  [203, 'Cloudharbor Hosting'],
  [204, 'Stackline Tools'],
  [205, 'Adwell Ads'],
  [206, 'Brightline Media'],
  [207, 'Northgate Contracting'],
  [208, 'Pixel & Pine Design'],
  [209, 'Cedar & Pine Legal'],
  [210, 'Shieldmark Insurance'],
  [211, 'First Meridian Bank'],
  [212, 'Skyway Travel'],
  [213, 'Orchard Hardware'],
  [214, 'State Tax Board'],
  [215, 'Lisbon Design Studio'],
];
const V = Object.fromEntries(VENDORS.map(([id, name]) => [name, id]));
const QB_CUSTOMER_ID = (n) => 300 + n;

function buildQuickBooks(stripe) {
  /** @type {{date:string,type:string,doc:string|null,vendor:number|null,customer:number|null,memo:string|null,currency:string,lines:{account:number,amount:number}[],link?:string}[]} */
  const txns = [];
  let docSeq = 1000;
  const add = (date, type, lines, opts = {}) => {
    if (date > AS_OF) return;
    const currency = opts.currency ?? 'USD';
    const debit = sum(lines.map((l) => (isDebitNatural(A[l.account]) ? l.amount : -l.amount)));
    if (debit !== 0) throw new Error(`Unbalanced transaction on ${date}: ${opts.memo}`);
    txns.push({
      date,
      type,
      doc: opts.doc ?? null,
      vendor: opts.vendor ?? null,
      customer: null,
      memo: opts.memo ?? null,
      currency,
      lines,
      link: opts.link,
    });
  };
  const nextDoc = () => String((docSeq += 1));
  /** Money out of checking to one or more non-cash accounts. */
  const pay = (date, type, vendor, memo, parts, from = 35) =>
    add(
      date,
      type,
      [
        { account: from, amount: -sum(parts.map((p) => p[1])) },
        ...parts.map(([account, amount]) => ({ account, amount })),
      ],
      {
        vendor,
        memo,
        doc: type === 'Check' ? nextDoc() : null,
      },
    );
  /** A purchase on the company card. */
  const card = (date, vendor, memo, account, amount) =>
    add(
      date,
      'Expense',
      [
        { account: 42, amount },
        { account, amount },
      ],
      { vendor, memo },
    );

  // Setup entry: the opening balance.
  add(
    '2024-11-01',
    'Journal Entry',
    [
      { account: 35, amount: 15000000 },
      { account: 60, amount: 15000000 },
    ],
    {
      memo: 'Opening Balance',
      doc: 'OB-1',
    },
  );
  // Funding and the loan.
  add(
    '2025-02-10',
    'Deposit',
    [
      { account: 35, amount: 200000000 },
      { account: 61, amount: 200000000 },
    ],
    {
      memo: 'Seed round: Series Seed Preferred Stock',
    },
  );
  add(
    '2025-02-12',
    'Transfer',
    [
      { account: 35, amount: -160000000 },
      { account: 36, amount: 160000000 },
    ],
    {
      memo: 'Move seed funds to savings',
    },
  );
  add(
    '2025-06-02',
    'Deposit',
    [
      { account: 35, amount: 12000000 },
      { account: 50, amount: 12000000 },
    ],
    {
      vendor: V['First Meridian Bank'],
      memo: 'Term loan proceeds',
    },
  );
  add(
    '2026-03-20',
    'Check',
    [
      { account: 35, amount: -1500000 },
      { account: 62, amount: -1500000 },
    ],
    {
      memo: 'Owner distribution',
      doc: nextDoc(),
    },
  );

  // Stripe payouts arrive as deposits: sales and one-off services in, fees and refunds netted off.
  const btById = Object.fromEntries(stripe.balanceTransactions.map((b) => [b.id, b]));
  const chargeById = Object.fromEntries(stripe.charges.map((c) => [c.id, c]));
  const invoiceById = Object.fromEntries(stripe.invoices.map((i) => [i.id, i]));
  for (const payout of stripe.payouts) {
    let recurring = 0;
    let oneOff = 0;
    let fees = 0;
    let refunded = 0;
    for (const id of payout.metadata.balance_transactions.split(',')) {
      const bt = btById[id];
      if (bt.type === 'refund') {
        refunded += -bt.amount;
        continue;
      }
      fees += bt.fee;
      const invoice = invoiceById[chargeById[bt.source].invoice];
      const recurringNet = sum(
        invoice.lines.data
          .filter((l) => l.type === 'subscription')
          .map((l) => l.amount - sum(l.discount_amounts.map((d) => d.amount))),
      );
      recurring += invoice.currency === 'usd' ? recurringNet : 0;
      oneOff += bt.amount - (invoice.currency === 'usd' ? recurringNet : 0);
    }
    const lines = [{ account: 35, amount: payout.amount }];
    if (recurring) lines.push({ account: 70, amount: recurring });
    if (oneOff) lines.push({ account: 71, amount: oneOff });
    if (refunded) lines.push({ account: 72, amount: -refunded });
    lines.push({ account: 81, amount: fees });
    add(new Date(payout.arrival_date * 1000).toISOString().slice(0, 10), 'Deposit', lines, {
      memo: `Stripe payout ${payout.id}`,
      link: payout.id,
    });
  }

  // Month by month.
  const monthlyWages = (m) =>
    m < '2025-03' ? 2400000 : m < '2025-09' ? 3800000 : m < '2026-03' ? 5200000 : 6100000;
  const mrrGuess = (m) =>
    sum(
      CUSTOMERS.map((c) =>
        planIn(c, m) ? PRODUCTS[planIn(c, m)].amount / (planIn(c, m) === 'annual' ? 12 : 1) : 0,
      ),
    );
  let loanBalance = 0;
  let cardPurchases = {}; // month -> total charged to the card
  const contractorBills = {}; // month -> [{vendor, amount, doc}]
  const cardSpend = (date, vendor, memo, account, amount) => {
    if (date > AS_OF) return;
    card(date, vendor, memo, account, amount);
    cardPurchases[monthOf(date)] = (cardPurchases[monthOf(date)] ?? 0) + amount;
  };

  for (const m of MONTHS) {
    const prev = addMonths(m, -1);
    // Rent (co-working until February 2025, then an office).
    if (m < '2025-03') pay(`${m}-01`, 'Check', V['Deskloft Coworking'], 'Co-working desks', [[93, 120000]]);
    else pay(`${m}-01`, 'Check', V['Harlan Street Properties'], 'Office rent', [[93, 450000]]);
    pay(`${m}-02`, 'Expense', V['First Meridian Bank'], 'Monthly account fee', [[102, 2500]]);

    // The card: last month's purchases are paid in full on the 5th.
    if (cardPurchases[prev])
      add(
        `${m}-05`,
        'Credit Card Payment',
        [
          { account: 35, amount: -cardPurchases[prev] },
          { account: 42, amount: -cardPurchases[prev] },
        ],
        {
          memo: 'Company card payment',
        },
      );
    cardSpend(
      `${m}-03`,
      V['Cloudharbor Hosting'],
      'Cloud hosting',
      80,
      60000 + roundHalfAway(mrrGuess(m) * 0.04) + centsBetween(0, 150),
    );
    cardSpend(`${m}-08`, V['Stackline Tools'], 'Software subscriptions', 94, centsBetween(1100, 1900));
    cardSpend(`${m}-12`, V['Adwell Ads'], 'Online ads', 95, centsBetween(1500, 3200));
    cardSpend(`${m}-26`, V['Adwell Ads'], 'Online ads', 95, centsBetween(1500, 3200));
    if (random() < 0.4) cardSpend(`${m}-18`, V['Skyway Travel'], 'Team travel', 99, centsBetween(400, 2400));

    // Contractors: a bill on the 20th, paid on the 10th of the next month.
    for (const bill of contractorBills[prev] ?? [])
      add(
        `${m}-10`,
        'Bill Payment (Check)',
        [
          { account: 35, amount: -bill.amount },
          { account: 33, amount: -bill.amount },
        ],
        {
          vendor: bill.vendor,
          memo: `Payment for bill ${bill.doc}`,
          doc: nextDoc(),
        },
      );
    contractorBills[m] = [];
    const bill = (date, vendor, amount, memo) => {
      if (date > AS_OF) return;
      const doc = `B-${nextDoc()}`;
      add(
        date,
        'Bill',
        [
          { account: 96, amount },
          { account: 33, amount },
        ],
        { vendor, memo, doc },
      );
      contractorBills[m].push({ vendor, amount, doc });
    };
    bill(`${m}-20`, V['Northgate Contracting'], dollarsBetween(6000, 9000), 'Contract engineering');
    if (random() < 0.35) bill(`${m}-22`, V['Pixel & Pine Design'], dollarsBetween(1800, 3200), 'Design work');

    // Payroll twice a month.
    const half = monthlyWages(m) / 2;
    for (const day of ['15', pad(daysIn(m))])
      pay(`${m}-${day}`, 'Payroll Check', null, 'Payroll', [
        [91, half],
        [92, roundHalfAway(half * 0.08)],
      ]);

    // The term loan: $3,000 of principal plus 0.9% interest on the balance, on the 25th.
    if (m === '2025-06') loanBalance = 12000000;
    if (m >= '2025-07' && loanBalance > 0 && `${m}-25` <= AS_OF) {
      const interest = roundHalfAway(loanBalance * 0.009);
      add(
        `${m}-25`,
        'Check',
        [
          { account: 35, amount: -(300000 + interest) },
          { account: 50, amount: -300000 },
          { account: 100, amount: interest },
        ],
        {
          vendor: V['First Meridian Bank'],
          memo: 'Term loan payment (principal and interest)',
          doc: nextDoc(),
        },
      );
      loanBalance -= 300000;
    }

    // Now and then, small spending nobody categorised.
    if (m !== '2026-01' && random() < 0.3)
      pay(`${m}-14`, 'Expense', null, 'Card reader purchase?', [[101, centsBetween(40, 260)]]);
  }

  // One-offs and the planted edge cases.
  for (const m of ['2025-01', '2026-01'])
    pay(`${m}-09`, 'Check', V['Shieldmark Insurance'], 'Annual business insurance', [[98, 720000]]);
  for (const m of ['2025-03', '2025-06', '2025-09', '2025-12', '2026-03', '2026-06', '2026-09'])
    pay(`${m}-11`, 'Check', V['Cedar & Pine Legal'], 'Quarterly legal retainer', [[97, 350000]]);
  pay('2025-03-03', 'Check', V['Harlan Street Properties'], 'Office security deposit', [[41, 900000]]);
  pay('2025-03-06', 'Check', V['Orchard Hardware'], 'Laptops for new hires', [[40, 760000]]);
  pay('2025-09-04', 'Check', V['Orchard Hardware'], 'Laptops for new hires', [[40, 980000]]);
  pay('2026-03-05', 'Check', V['Orchard Hardware'], 'Laptops for new hires', [[40, 640000]]);
  pay('2025-10-07', 'Check', V['Brightline Media'], 'Launch event sponsorship', [[95, 1000000]]);
  pay('2026-04-17', 'Check', V['State Tax Board'], 'Late filing penalty', [[111, 125000]]);
  // A vendor refund paid into the bank.
  add(
    '2025-12-18',
    'Deposit',
    [
      { account: 35, amount: 48000 },
      { account: 94, amount: -48000 },
    ],
    {
      vendor: V['Stackline Tools'],
      memo: 'Refund for unused seats',
    },
  );
  // Look-alikes 9 days apart: flagged (and still counted).
  pay('2026-05-07', 'Check', V['Brightline Media'], 'Spring campaign', [[95, 600000]]);
  pay('2026-05-16', 'Check', V['Brightline Media'], 'Spring campaign', [[95, 600000]]);
  // The same vendor and amount 12 days apart: not flagged.
  pay('2026-07-06', 'Check', V['Cedar & Pine Legal'], 'Contract review', [[97, 400000]]);
  pay('2026-07-18', 'Check', V['Cedar & Pine Legal'], 'Contract review', [[97, 400000]]);
  // January 2026: a run of spending nobody categorised (more than 10% of the month's transactions).
  for (const day of ['06', '07', '13', '16', '21', '23', '27'])
    pay(`2026-01-${day}`, 'Expense', null, 'Uncategorised card-reader charge', [
      [101, centsBetween(60, 480)],
    ]);
  // A bill in euros: stored, flagged, left out of every sum.
  add(
    '2026-06-18',
    'Bill',
    [
      { account: 96, amount: 180000 },
      { account: 33, amount: 180000 },
    ],
    {
      vendor: V['Lisbon Design Studio'],
      memo: 'Brand refresh (billed in EUR)',
      doc: 'B-EUR-1',
      currency: 'EUR',
    },
  );

  // Order by date, then walk the months to add what depends on balances: top-ups from savings and
  // the interest the savings account earns.
  txns.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const balanceOn = (account, date, list) =>
    sum(
      list
        .filter((t) => t.currency === 'USD' && t.date <= date)
        .flatMap((t) => t.lines.filter((l) => l.account === account).map((l) => l.amount)),
    );
  const extra = [];
  for (const m of MONTHS) {
    const all = () => [...txns, ...extra];
    const prevEnd = addDays(`${m}-01`, -1);
    if (
      balanceOn(35, prevEnd, all()) < 15000000 &&
      balanceOn(36, prevEnd, all()) >= 15000000 &&
      `${m}-03` <= AS_OF
    )
      extra.push({
        date: `${m}-03`,
        type: 'Transfer',
        doc: null,
        vendor: null,
        customer: null,
        memo: 'Top up checking from savings',
        currency: 'USD',
        lines: [
          { account: 36, amount: -15000000 },
          { account: 35, amount: 15000000 },
        ],
      });
    const end = lastDay(m);
    if (end <= AS_OF) {
      const interest = roundHalfAway(balanceOn(36, end, all()) * 0.0035);
      if (interest > 0)
        extra.push({
          date: end,
          type: 'Deposit',
          doc: null,
          vendor: V['First Meridian Bank'],
          customer: null,
          memo: 'Interest earned',
          currency: 'USD',
          lines: [
            { account: 36, amount: interest },
            { account: 110, amount: interest },
          ],
        });
    }
  }
  const all = [...txns, ...extra];
  // Stable order: by date, then by the order created. IDs follow that order.
  const ordered = all
    .map((t, i) => ({ t, i }))
    .sort((a, b) => (a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i))
    .map(({ t }, i) => ({ ...t, id: String(1001 + i) }));
  return ordered;
}

// ---------------------------------------------------------------- ledgers and reports

/** Per account: lines in date order with the running balance. Non-USD lines never move the balance. */
function buildLedger(txns) {
  const perAccount = new Map(ACCOUNTS.map((a) => [a[0], []]));
  for (const t of txns) {
    const seenPerAccount = {};
    for (const l of t.lines) {
      seenPerAccount[l.account] = (seenPerAccount[l.account] ?? 0) + 1;
      const others = t.lines.filter((o) => o !== l);
      perAccount.get(l.account).push({
        txn: t,
        account: l.account,
        amount: l.amount,
        k: seenPerAccount[l.account],
        split: others.length === 1 ? others[0].account : null,
      });
    }
  }
  for (const lines of perAccount.values()) {
    let balance = 0;
    lines.forEach((line, i) => {
      if (line.txn.currency === 'USD') balance += line.amount;
      line.balance = balance;
      line.order = i + 1;
    });
  }
  return perAccount;
}

const col = (value, id) => (id === undefined ? { value } : { value, id: String(id) });

function generalLedgerReport(month, ledger) {
  const start = `${month}-01`;
  const end = month === LAST_MONTH ? AS_OF : lastDay(month);
  const rows = [];
  for (const [id] of ACCOUNTS) {
    const account = A[id];
    const lines = ledger.get(id);
    const before = lines.filter((l) => l.txn.date < start);
    const inMonth = lines.filter((l) => l.txn.date >= start && l.txn.date <= end);
    const opening = before.length ? before.at(-1).balance : 0;
    if (!inMonth.length && opening === 0) continue;
    const dataRows = [
      {
        ColData: [
          col('Beginning Balance'),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
          col(money(opening)),
          col(''),
        ],
        type: 'Data',
      },
      ...inMonth.map((l) => {
        const name = l.txn.vendor ? VENDORS.find((v) => v[0] === l.txn.vendor) : null;
        return {
          ColData: [
            col(l.txn.date),
            col(l.txn.type, l.txn.id),
            col(l.txn.doc ?? ''),
            name ? col(name[1], name[0]) : col(''),
            col(l.txn.memo ?? ''),
            l.split ? col(fqn(A[l.split]), l.split) : col('-Split-'),
            col(money(l.amount)),
            col(money(l.balance)),
            col(l.txn.currency),
          ],
          type: 'Data',
        };
      }),
    ];
    rows.push({
      Header: {
        ColData: [
          col(fqn(account), id),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
        ],
      },
      Rows: { Row: dataRows },
      Summary: {
        ColData: [
          col(`Total for ${fqn(account)}`),
          col(''),
          col(''),
          col(''),
          col(''),
          col(''),
          col(money(sum(inMonth.filter((l) => l.txn.currency === 'USD').map((l) => l.amount)))),
          col(''),
          col(''),
        ],
      },
      type: 'Section',
    });
  }
  return {
    Header: {
      Time: REPORT_TIME,
      ReportName: 'GeneralLedger',
      ReportBasis: 'Accrual',
      StartPeriod: start,
      EndPeriod: end,
      Currency: 'USD',
      Option: [{ Name: 'NoReportData', Value: 'false' }],
    },
    Columns: {
      Column: [
        ['Date', 'tx_date'],
        ['Transaction Type', 'txn_type'],
        ['Num', 'doc_num'],
        ['Name', 'name'],
        ['Memo/Description', 'memo'],
        ['Split', 'split_acc'],
        ['Amount', 'subt_nat_amount'],
        ['Balance', 'rbal_nat_amount'],
        ['Currency', 'currency'],
      ].map(([ColTitle, key]) => ({
        ColTitle,
        ColType: key === 'subt_nat_amount' || key === 'rbal_nat_amount' ? 'Money' : 'String',
        MetaData: [{ Name: 'ColKey', Value: key }],
      })),
    },
    Rows: { Row: rows },
  };
}

/** Activity per account in a date range (USD only). */
function activity(ledger, from, to) {
  const out = {};
  for (const [id, lines] of ledger)
    out[id] = sum(
      lines
        .filter((l) => l.txn.currency === 'USD' && l.txn.date >= from && l.txn.date <= to)
        .map((l) => l.amount),
    );
  return out;
}

function pnlTotals(act) {
  const of = (type) => sum(ACCOUNTS.filter((a) => a[2] === type).map((a) => act[a[0]]));
  const income = of('Income');
  const cogs = of('Cost of Goods Sold');
  const expenses = of('Expense');
  const otherIncome = of('Other Income');
  const otherExpenses = of('Other Expense');
  return {
    income,
    cogs,
    expenses,
    otherIncome,
    otherExpenses,
    netIncome: income - cogs - expenses + otherIncome - otherExpenses,
  };
}

function profitAndLossReport(month, ledger) {
  const act = activity(ledger, `${month}-01`, lastDay(month));
  const t = pnlTotals(act);
  const accountRows = (type) => {
    const rows = [];
    for (const a of ACCOUNTS.filter((x) => x[2] === type && x[5] === null)) {
      const children = ACCOUNTS.filter((x) => x[5] === a[0]);
      if (children.length) {
        const childRows = children
          .filter((c) => act[c[0]] !== 0)
          .map((c) => ({ ColData: [col(c[1], c[0]), col(money(act[c[0]]))], type: 'Data' }));
        const total = act[a[0]] + sum(children.map((c) => act[c[0]]));
        if (total === 0 && !childRows.length) continue;
        rows.push({
          Header: { ColData: [col(a[1], a[0]), col(act[a[0]] ? money(act[a[0]]) : '')] },
          Rows: { Row: childRows },
          Summary: { ColData: [col(`Total ${a[1]}`), col(money(total))] },
          type: 'Section',
        });
      } else if (act[a[0]] !== 0)
        rows.push({ ColData: [col(a[1], a[0]), col(money(act[a[0]]))], type: 'Data' });
    }
    return rows;
  };
  const section = (title, group, type, total) => ({
    Header: { ColData: [col(title), col('')] },
    Rows: { Row: accountRows(type) },
    Summary: { ColData: [col(`Total ${title}`), col(money(total))] },
    type: 'Section',
    group,
  });
  const line = (title, group, value) => ({
    Summary: { ColData: [col(title), col(money(value))] },
    type: 'Section',
    group,
  });
  return {
    Header: {
      Time: REPORT_TIME,
      ReportName: 'ProfitAndLoss',
      ReportBasis: 'Accrual',
      StartPeriod: `${month}-01`,
      EndPeriod: lastDay(month),
      SummarizeColumnsBy: 'Total',
      Currency: 'USD',
      Option: [
        { Name: 'AccountingStandard', Value: 'GAAP' },
        { Name: 'NoReportData', Value: 'false' },
      ],
    },
    Columns: {
      Column: [
        { ColTitle: '', ColType: 'Account', MetaData: [{ Name: 'ColKey', Value: 'account' }] },
        { ColTitle: 'Total', ColType: 'Money', MetaData: [{ Name: 'ColKey', Value: 'total' }] },
      ],
    },
    Rows: {
      Row: [
        section('Income', 'Income', 'Income', t.income),
        section('Cost of Goods Sold', 'COGS', 'Cost of Goods Sold', t.cogs),
        line('Gross Profit', 'GrossProfit', t.income - t.cogs),
        section('Expenses', 'Expenses', 'Expense', t.expenses),
        line('Net Operating Income', 'NetOperatingIncome', t.income - t.cogs - t.expenses),
        section('Other Income', 'OtherIncome', 'Other Income', t.otherIncome),
        section('Other Expenses', 'OtherExpenses', 'Other Expense', t.otherExpenses),
        line('Net Other Income', 'NetOtherIncome', t.otherIncome - t.otherExpenses),
        line('Net Income', 'NetIncome', t.netIncome),
      ],
    },
  };
}

function balanceSheetReport(month, ledger) {
  const end = lastDay(month);
  const bal = activity(ledger, '0000-00-00', end);
  const year = month.slice(0, 4);
  const priorIncome = pnlTotals(activity(ledger, '0000-00-00', `${Number(year) - 1}-12-31`)).netIncome;
  const ytdIncome = pnlTotals(activity(ledger, `${year}-01-01`, end)).netIncome;
  const rowsOf = (type) =>
    ACCOUNTS.filter((a) => a[2] === type && bal[a[0]] !== 0).map((a) => ({
      ColData: [col(a[1], a[0]), col(money(bal[a[0]]))],
      type: 'Data',
    }));
  const totalOf = (type) => sum(ACCOUNTS.filter((a) => a[2] === type).map((a) => bal[a[0]]));
  const section = (title, group, rows, total) => ({
    Header: { ColData: [col(title), col('')] },
    Rows: { Row: rows },
    Summary: { ColData: [col(`Total ${title}`), col(money(total))] },
    type: 'Section',
    group,
  });
  const bank = totalOf('Bank');
  const assets = bank + totalOf('Accounts Receivable') + totalOf('Fixed Asset') + totalOf('Other Asset');
  const liabilities = totalOf('Accounts Payable') + totalOf('Credit Card') + totalOf('Long Term Liability');
  const equityRows = [
    ...ACCOUNTS.filter((a) => a[2] === 'Equity' && a[0] !== 63 && bal[a[0]] !== 0).map((a) => ({
      ColData: [col(a[1], a[0]), col(money(bal[a[0]]))],
      type: 'Data',
    })),
    { ColData: [col('Retained Earnings', 63), col(money(priorIncome))], type: 'Data' },
    { ColData: [col('Net Income'), col(money(ytdIncome))], type: 'Data' },
  ];
  const equity = totalOf('Equity') + priorIncome + ytdIncome;
  if (assets !== liabilities + equity) throw new Error(`Balance sheet does not balance for ${month}`);
  return {
    Header: {
      Time: REPORT_TIME,
      ReportName: 'BalanceSheet',
      ReportBasis: 'Accrual',
      StartPeriod: COVERED_FROM,
      EndPeriod: end,
      SummarizeColumnsBy: 'Total',
      Currency: 'USD',
      Option: [{ Name: 'AccountingStandard', Value: 'GAAP' }],
    },
    Columns: {
      Column: [
        { ColTitle: '', ColType: 'Account', MetaData: [{ Name: 'ColKey', Value: 'account' }] },
        { ColTitle: 'Total', ColType: 'Money', MetaData: [{ Name: 'ColKey', Value: 'total' }] },
      ],
    },
    Rows: {
      Row: [
        section(
          'ASSETS',
          'TotalAssets',
          [
            section('Bank Accounts', 'BankAccounts', rowsOf('Bank'), bank),
            section(
              'Accounts Receivable',
              'AR',
              rowsOf('Accounts Receivable'),
              totalOf('Accounts Receivable'),
            ),
            section('Fixed Assets', 'FixedAssets', rowsOf('Fixed Asset'), totalOf('Fixed Asset')),
            section('Other Assets', 'OtherAssets', rowsOf('Other Asset'), totalOf('Other Asset')),
          ],
          assets,
        ),
        section(
          'LIABILITIES AND EQUITY',
          'TotalLiabilitiesAndEquity',
          [
            section(
              'Liabilities',
              'Liabilities',
              [
                section('Accounts Payable', 'AP', rowsOf('Accounts Payable'), totalOf('Accounts Payable')),
                section('Credit Cards', 'CreditCards', rowsOf('Credit Card'), totalOf('Credit Card')),
                section(
                  'Long-Term Liabilities',
                  'LongTermLiabilities',
                  rowsOf('Long Term Liability'),
                  totalOf('Long Term Liability'),
                ),
              ],
              liabilities,
            ),
            section('Equity', 'Equity', equityRows, equity),
          ],
          liabilities + equity,
        ),
      ],
    },
  };
}

// ---------------------------------------------------------------- canonical rows

const utcDate = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);
const base = (source, id, sourceId, currency, rawRef) => ({
  id,
  company_id: COMPANY_ID,
  source,
  source_id: String(sourceId),
  currency,
  raw_ref: rawRef,
  version: 1,
  deleted_at: null,
});

function cashFlowClass(a) {
  if (a.type === 'Bank') return 'cash';
  if (a.type === 'Credit Card') return 'card';
  if (a.type === 'Equity') return a.subType === 'OpeningBalanceEquity' ? 'setup' : 'financing';
  if (a.type === 'Long Term Liability') return 'financing';
  if (
    a.type === 'Other Current Liability' &&
    ['LoanPayable', 'LineOfCredit', 'NotesPayable'].includes(a.subType)
  )
    return 'financing';
  if (a.subType === 'InterestPaid') return 'financing';
  if (a.type === 'Fixed Asset') return 'investing'; // ADR-0102
  return 'operating';
}

function buildCanonical(stripe, txns, ledger) {
  const company = {
    company_id: COMPANY_ID,
    name: COMPANY_NAME,
    currency: 'usd',
    is_test_company: true,
    covered_from: COVERED_FROM,
    data_as_of: AS_OF,
  };
  const accountId = (id) => `qb:account:${id}`;
  const qb_accounts = ACCOUNTS.map(([id]) => {
    const a = A[id];
    return {
      ...base('quickbooks', accountId(id), id, 'usd', `quickbooks/accounts.json#${id}`),
      name: a.name,
      fully_qualified_name: fqn(a),
      account_type: a.type,
      account_sub_type: a.subType,
      classification: a.classification,
      parent_id: a.parent ? accountId(a.parent) : null,
      cash_flow_class: cashFlowClass(a),
      is_bank: a.type === 'Bank',
      bank_needs_confirmation: false,
      is_uncategorised: [
        'Uncategorized Income',
        'Uncategorized Expense',
        'Uncategorized Asset',
        'Ask My Accountant',
      ].includes(a.name),
      active: true,
    };
  });
  const setupTxns = new Set(
    txns.filter((t) => t.lines.some((l) => A[l.account].subType === 'OpeningBalanceEquity')).map((t) => t.id),
  );
  const qb_ledger_lines = [];
  for (const [id, lines] of ledger)
    for (const l of lines)
      qb_ledger_lines.push({
        ...base(
          'quickbooks',
          `qb:line:${l.txn.id}:${id}:${l.k}`,
          `${l.txn.id}:${id}:${l.k}`,
          l.txn.currency.toLowerCase(),
          `quickbooks/general-ledger/${monthOf(l.txn.date)}.json#${l.txn.id}`,
        ),
        txn_id: `qb:txn:${l.txn.id}`,
        txn_type: l.txn.type,
        txn_date: l.txn.date,
        doc_number: l.txn.doc,
        account_id: accountId(id),
        amount_cents: l.amount,
        balance_cents: l.balance,
        line_order: l.order,
        counterparty_id: l.txn.vendor ? `qb:vendor:${l.txn.vendor}` : null,
        memo: l.txn.memo,
        basis: 'accrual',
        is_opening_balance: setupTxns.has(l.txn.id),
      });
  qb_ledger_lines.sort((a, b) =>
    a.txn_date < b.txn_date ? -1 : a.txn_date > b.txn_date ? 1 : a.id < b.id ? -1 : 1,
  );

  const qb_report_totals = [];
  for (const month of MONTHS.filter((m) => lastDay(m) <= AS_OF)) {
    const t = pnlTotals(activity(ledger, `${month}-01`, lastDay(month)));
    const bal = activity(ledger, '0000-00-00', lastDay(month));
    const push = (report, key, amount, account = null) =>
      qb_report_totals.push({
        ...base(
          'quickbooks',
          `qb:report:${report}:${month}:${key}${account ? `:${account}` : ''}`,
          `${report}:${month}:${key}${account ? `:${account}` : ''}`,
          'usd',
          `quickbooks/${report === 'ProfitAndLoss' ? 'profit-and-loss' : 'balance-sheet'}/${month}.json`,
        ),
        report,
        month,
        row_key: key,
        account_id: account ? accountId(account) : null,
        amount_cents: amount,
        basis: 'accrual',
      });
    push('ProfitAndLoss', 'total_income', t.income);
    push('ProfitAndLoss', 'total_cogs', t.cogs);
    push('ProfitAndLoss', 'total_expenses', t.expenses);
    push('ProfitAndLoss', 'total_other_income', t.otherIncome);
    push('ProfitAndLoss', 'total_other_expenses', t.otherExpenses);
    push('ProfitAndLoss', 'net_income', t.netIncome);
    push('BalanceSheet', 'total_bank_accounts', bal[35] + bal[36]);
    for (const id of [35, 36]) push('BalanceSheet', 'account', bal[id], id);
  }

  const counterparties = [
    ...VENDORS.map(([id, name]) => ({
      ...base('quickbooks', `qb:vendor:${id}`, id, 'usd', `quickbooks/vendors.json#${id}`),
      kind: 'vendor',
      name,
    })),
    ...CUSTOMERS.map((c) => ({
      ...base(
        'quickbooks',
        `qb:customer:${QB_CUSTOMER_ID(c.n)}`,
        QB_CUSTOMER_ID(c.n),
        'usd',
        `quickbooks/customers.json#${QB_CUSTOMER_ID(c.n)}`,
      ),
      kind: 'customer',
      name: c.name,
    })),
  ];

  const sb = (type, obj, file) => ({
    ...base(
      'stripe',
      `stripe:${type}:${obj.id}`,
      obj.id,
      obj.currency ?? 'usd',
      `stripe/${file}.json#${obj.id}`,
    ),
    livemode: obj.livemode ?? false,
  });
  const stripe_customers = stripe.customers.map((c) => ({
    ...sb('customer', c, 'customers'),
    name: c.name,
    created_date: utcDate(c.created),
  }));
  const stripe_products = stripe.products.map((p) => ({ ...sb('product', p, 'products'), name: p.name }));
  const canonicalPrice = (p) => ({
    ...sb('price', p, 'prices'),
    product_id: `stripe:product:${p.product}`,
    unit_amount_cents: p.unit_amount,
    price_type: p.type,
    interval: p.recurring ? p.recurring.interval : null,
    interval_count: p.recurring ? p.recurring.interval_count : null,
  });
  const stripe_prices = stripe.prices.map(canonicalPrice);
  const stripe_subscriptions = stripe.subscriptions.map((s) => ({
    ...sb('subscription', s, 'subscriptions'),
    customer_id: `stripe:customer:${s.customer}`,
    status: s.status,
    price_id: `stripe:price:${s.items.data[0].price.id}`,
    quantity: s.items.data[0].quantity,
    start_date: utcDate(s.start_date),
    canceled_date: s.canceled_at ? utcDate(s.canceled_at) : null,
    ended_date: s.ended_at ? utcDate(s.ended_at) : null,
    discount_percent_off: null,
  }));
  const stripe_invoices = stripe.invoices.map((i) => ({
    ...sb('invoice', i, 'invoices'),
    customer_id: `stripe:customer:${i.customer}`,
    subscription_id: i.subscription ? `stripe:subscription:${i.subscription}` : null,
    number: i.number,
    status: i.status,
    invoice_date: utcDate(i.created),
    paid_date: i.status_transitions.paid_at ? utcDate(i.status_transitions.paid_at) : null,
    subtotal_cents: i.subtotal,
    discount_cents: i.subtotal - i.total,
    tax_cents: i.tax ?? 0,
    total_cents: i.total,
  }));
  const stripe_invoice_lines = stripe.invoices.flatMap((i) =>
    i.lines.data.map((l) => {
      const discount = sum(l.discount_amounts.map((d) => d.amount));
      return {
        ...base('stripe', `stripe:il:${l.id}`, l.id, l.currency, `stripe/invoices.json#${i.id}`),
        livemode: l.livemode,
        invoice_id: `stripe:invoice:${i.id}`,
        customer_id: `stripe:customer:${i.customer}`,
        subscription_id: l.subscription ? `stripe:subscription:${l.subscription}` : null,
        price_id: l.price ? `stripe:price:${l.price.id}` : null,
        product_id: l.price ? `stripe:product:${l.price.product}` : null,
        line_type: l.type,
        is_recurring: l.type === 'subscription' && l.price?.type === 'recurring',
        proration: l.proration,
        quantity: l.quantity,
        amount_cents: l.amount,
        discount_cents: discount,
        amount_net_cents: l.amount - discount,
        period_start_date: utcDate(l.period.start),
        period_end_date: utcDate(l.period.end),
        interval: l.price?.recurring ? l.price.recurring.interval : null,
        interval_count: l.price?.recurring ? l.price.recurring.interval_count : null,
      };
    }),
  );
  const stripe_charges = stripe.charges.map((c) => ({
    ...sb('charge', c, 'charges'),
    customer_id: c.customer ? `stripe:customer:${c.customer}` : null,
    invoice_id: c.invoice ? `stripe:invoice:${c.invoice}` : null,
    amount_cents: c.amount,
    amount_refunded_cents: c.amount_refunded,
    status: c.status,
    charge_date: utcDate(c.created),
    failure_code: c.failure_code,
  }));
  const stripe_refunds = stripe.refunds.map((r) => ({
    ...sb('refund', r, 'refunds'),
    charge_id: `stripe:charge:${r.charge}`,
    amount_cents: r.amount,
    status: r.status,
    refund_date: utcDate(r.created),
  }));
  const stripe_payouts = stripe.payouts.map((p) => ({
    ...sb('payout', p, 'payouts'),
    amount_cents: p.amount,
    status: p.status,
    created_date: utcDate(p.created),
    arrival_date: utcDate(p.arrival_date),
  }));
  const payoutOf = {};
  for (const p of stripe.payouts)
    for (const id of p.metadata.balance_transactions.split(',')) payoutOf[id] = p.id;
  const prefix = { charge: 'charge', refund: 'refund', payout: 'payout' };
  const stripe_balance_transactions = stripe.balanceTransactions.map((b) => ({
    ...base('stripe', `stripe:bt:${b.id}`, b.id, b.currency, `stripe/balance_transactions.json#${b.id}`),
    livemode: false,
    type: b.type,
    amount_cents: b.amount,
    fee_cents: b.fee,
    net_cents: b.net,
    created_date: utcDate(b.created),
    available_on_date: utcDate(b.available_on),
    source_object_id: b.source ? `stripe:${prefix[b.type]}:${b.source}` : null,
    payout_id:
      b.type === 'payout'
        ? `stripe:payout:${b.source}`
        : payoutOf[b.id]
          ? `stripe:payout:${payoutOf[b.id]}`
          : null,
  }));
  const record_links = txns
    .filter((t) => t.link)
    .map((t) => ({
      id: `link:payout:${t.link}`,
      company_id: COMPANY_ID,
      kind: 'stripe_payout_bank_deposit',
      stripe_payout_id: `stripe:payout:${t.link}`,
      qb_txn_id: `qb:txn:${t.id}`,
    }));

  return {
    company,
    qb_accounts,
    qb_ledger_lines,
    qb_report_totals,
    counterparties,
    stripe_customers,
    stripe_products,
    stripe_prices,
    stripe_subscriptions,
    stripe_invoices,
    stripe_invoice_lines,
    stripe_charges,
    stripe_refunds,
    stripe_payouts,
    stripe_balance_transactions,
    record_links,
  };
}

// ---------------------------------------------------------------- output

/** An array as JSON with one row per line: small on disk and readable in a diff. */
const rowsJson = (rows) =>
  rows.length ? `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n` : '[]\n';
const stripeList = (url, data) =>
  `{"object":"list","url":"${url}","has_more":false,"data":${rowsJson(data).trimEnd()}}\n`;
const pretty = (value) => `${JSON.stringify(value)}\n`;

/** Build every file. Returns a map of path (relative to the fixture folder) to file text. */
export function generate() {
  random = makeRandom(SEED);
  const files = new Map();
  const stripe = buildStripe();
  const txns = buildQuickBooks(stripe);
  const ledger = buildLedger(txns);

  // Stripe, newest first, the way the API lists them.
  const newestFirst = (xs) => [...xs].reverse();
  files.set('stripe/customers.json', stripeList('/v1/customers', newestFirst(stripe.customers)));
  files.set('stripe/products.json', stripeList('/v1/products', stripe.products));
  files.set('stripe/prices.json', stripeList('/v1/prices', stripe.prices));
  files.set('stripe/coupons.json', stripeList('/v1/coupons', stripe.coupons));
  files.set('stripe/subscriptions.json', stripeList('/v1/subscriptions', newestFirst(stripe.subscriptions)));
  files.set('stripe/invoices.json', stripeList('/v1/invoices', newestFirst(stripe.invoices)));
  files.set('stripe/charges.json', stripeList('/v1/charges', newestFirst(stripe.charges)));
  files.set('stripe/refunds.json', stripeList('/v1/refunds', newestFirst(stripe.refunds)));
  files.set('stripe/payouts.json', stripeList('/v1/payouts', newestFirst(stripe.payouts)));
  files.set(
    'stripe/balance_transactions.json',
    stripeList('/v1/balance_transactions', newestFirst(stripe.balanceTransactions)),
  );

  // QuickBooks.
  const meta = { CreateTime: '2024-11-01T09:00:00-08:00', LastUpdatedTime: '2026-11-19T21:30:00-08:00' };
  files.set(
    'quickbooks/company-info.json',
    pretty({
      CompanyInfo: {
        CompanyName: COMPANY_NAME,
        LegalName: COMPANY_NAME,
        CompanyAddr: {
          Id: '1',
          Line1: '410 Alder Way',
          City: 'Portland',
          CountrySubDivisionCode: 'OR',
          PostalCode: '97205',
        },
        FiscalYearStartMonth: 'January',
        Country: 'US',
        SupportedLanguages: 'en',
        NameValue: [
          { Name: 'NeoEnabled', Value: 'true' },
          { Name: 'IsQbdtMigrated', Value: 'false' },
        ],
        domain: 'QBO',
        sparse: false,
        Id: '1',
        SyncToken: '7',
        MetaData: meta,
      },
      time: REPORT_TIME,
    }),
  );
  files.set(
    'quickbooks/accounts.json',
    pretty({
      QueryResponse: {
        Account: ACCOUNTS.map(([id]) => {
          const a = A[id];
          const lines = ledger.get(id);
          return {
            Name: a.name,
            SubAccount: a.parent !== null,
            ...(a.parent !== null ? { ParentRef: { value: String(a.parent) } } : {}),
            FullyQualifiedName: fqn(a),
            Active: true,
            Classification: a.classification,
            AccountType: a.type,
            AccountSubType: a.subType,
            CurrentBalance: Number(money(lines.length ? lines.at(-1).balance : 0)),
            CurrencyRef: { value: 'USD', name: 'United States Dollar' },
            domain: 'QBO',
            sparse: false,
            Id: String(id),
            SyncToken: '0',
            MetaData: meta,
          };
        }),
        startPosition: 1,
        maxResults: ACCOUNTS.length,
      },
      time: REPORT_TIME,
    }),
  );
  files.set(
    'quickbooks/vendors.json',
    pretty({
      QueryResponse: {
        Vendor: VENDORS.map(([id, name]) => ({
          DisplayName: name,
          CompanyName: name,
          Active: true,
          Balance: 0,
          CurrencyRef: { value: name === 'Lisbon Design Studio' ? 'EUR' : 'USD' },
          domain: 'QBO',
          sparse: false,
          Id: String(id),
          SyncToken: '0',
          MetaData: meta,
        })),
        startPosition: 1,
        maxResults: VENDORS.length,
      },
      time: REPORT_TIME,
    }),
  );
  files.set(
    'quickbooks/customers.json',
    pretty({
      QueryResponse: {
        Customer: CUSTOMERS.map((c) => ({
          DisplayName: c.name,
          CompanyName: c.name,
          FullyQualifiedName: c.name,
          Active: true,
          Balance: 0,
          CurrencyRef: { value: 'USD' },
          domain: 'QBO',
          sparse: false,
          Id: String(QB_CUSTOMER_ID(c.n)),
          SyncToken: '0',
          MetaData: meta,
        })),
        startPosition: 1,
        maxResults: CUSTOMERS.length,
      },
      time: REPORT_TIME,
    }),
  );
  for (const month of MONTHS) {
    files.set(`quickbooks/general-ledger/${month}.json`, pretty(generalLedgerReport(month, ledger)));
    if (lastDay(month) <= AS_OF) {
      files.set(`quickbooks/profit-and-loss/${month}.json`, pretty(profitAndLossReport(month, ledger)));
      files.set(`quickbooks/balance-sheet/${month}.json`, pretty(balanceSheetReport(month, ledger)));
    }
  }
  // A sample of the change feed (CDC): one edited purchase and one deleted one.
  const sample = txns.filter((t) => t.type === 'Expense' && monthOf(t.date) === LAST_MONTH).slice(0, 2);
  files.set(
    'quickbooks/cdc-sample.json',
    pretty({
      CDCResponse: [
        {
          QueryResponse: [
            {
              Purchase: [
                {
                  Id: sample[0].id,
                  SyncToken: '1',
                  TxnDate: sample[0].date,
                  TotalAmt: Number(money(Math.abs(sample[0].lines[0].amount))),
                  PaymentType: 'CreditCard',
                  domain: 'QBO',
                  sparse: false,
                  MetaData: {
                    CreateTime: `${sample[0].date}T10:00:00-08:00`,
                    LastUpdatedTime: '2026-11-19T21:00:00-08:00',
                  },
                },
                {
                  Id: sample[1].id,
                  status: 'Deleted',
                  domain: 'QBO',
                  MetaData: { LastUpdatedTime: '2026-11-19T21:05:00-08:00' },
                },
              ],
              startPosition: 1,
              maxResults: 2,
            },
          ],
        },
      ],
      time: REPORT_TIME,
    }),
  );

  // Canonical rows.
  const canonical = buildCanonical(stripe, txns, ledger);
  for (const [name, rows] of Object.entries(canonical))
    files.set(
      `canonical/${name}.json`,
      name === 'company' ? `${JSON.stringify(rows, null, 2)}\n` : rowsJson(rows),
    );
  return files;
}

/** Write the fixture folder from empty. */
export function writeAll() {
  const files = generate();
  for (const folder of ['stripe', 'quickbooks', 'canonical'])
    if (existsSync(join(OUT_DIR, folder))) rmSync(join(OUT_DIR, folder), { recursive: true });
  let bytes = 0;
  for (const [path, text] of files) {
    const full = join(OUT_DIR, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    bytes += Buffer.byteLength(text);
  }
  return { count: files.size, bytes };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { count, bytes } = writeAll();
  console.log(
    `Practice company written: ${count} files, ${(bytes / 1024 / 1024).toFixed(2)} MB, under fixtures/practice-company/`,
  );
}
