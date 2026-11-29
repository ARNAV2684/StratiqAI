// S8.5.2 · Northstar fixtures, built from the Drive sample data.
//
// Northstar Metrics, Inc. is the fictional company in Arnav's Drive sample data (Aug 2025 – Jul 2026),
// with known problems planted in it. This script reads the copies in fixtures/northstar/source/ (the
// Drive files, never edited; the Excel sheets saved as CSV by northstar/xlsx_to_csv.py) and writes the
// cleaned rows the engine reads to fixtures/northstar/canonical/, in the same shape as the practice
// company's. It cleans nothing away: broken amounts, double payments and the refund taken twice go
// through exactly as exported, so the tests can prove the engine flags them. Every cleaning choice is
// written in fixtures/northstar/notes.md.
//
// Deterministic: no clock, no randomness. Running it twice writes byte-identical files (a test checks).
//
// Run: pnpm fixtures:northstar
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SOURCE_DIR = join(ROOT, 'fixtures', 'northstar', 'source');
export const OUT_DIR = join(ROOT, 'fixtures', 'northstar', 'canonical');

export const COMPANY_ID = 'northstar';
export const COMPANY_NAME = 'Northstar Metrics, Inc.';
/** The profit and loss report covers 1 Aug 2025 – 31 Jul 2026; the data is as of its last day. */
export const AS_OF = '2026-07-31';
export const COVERED_FROM = '2025-08-01';
const TDA = 'quickbooks-transaction-detail-by-account.csv';
const PNL = 'quickbooks-profit-and-loss-by-month.csv';

// ---------------------------------------------------------------- reading the source

/** RFC 4180 CSV: quoted cells may hold commas and doubled quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/\r\n/g, '\n');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const read = (file) => parseCsv(readFileSync(join(SOURCE_DIR, file), 'utf8'));
/** A CSV with a header row, as objects. */
const readTable = (file) => {
  const [header, ...rows] = read(file);
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
};

/**
 * Dollars as written (`-124195.79999999999`, `5620.22`, `1800.00`) to whole cents, rounding half away
 * from zero on the decimal digits themselves, never through floating point.
 */
export function toCents(text) {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(text).trim());
  if (!m) throw new Error(`Not an amount: "${text}"`);
  const [, sign, whole, frac = ''] = m;
  let cents = BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
  if ((frac[2] ?? '0') >= '5') cents += 1n;
  const n = Number(cents);
  return sign === '-' && n !== 0 ? -n : n;
}

/** `08/01/2025` → `2025-08-01`. */
const fromMdy = (s) => `${s.slice(6, 10)}-${s.slice(0, 2)}-${s.slice(3, 5)}`;
/** `2025-08-01 12:00` → `2025-08-01`. */
const dayOf = (s) => (s ? s.slice(0, 10) : null);

// ---------------------------------------------------------------- accounts

// The export names some accounts two ways: the section heading (the name QuickBooks' profit and loss
// report uses) and, in the Split column, a full name. Each account is filed under its section name;
// the other spellings are aliases (notes.md, "Accounts").
// [source id, name, type, sub-type, classification, cash-flow class, aliases]
const ACCOUNT_ROWS = [
  [1, 'Mercury Checking', 'Bank', 'Checking', 'Asset', 'cash', []],
  [2, 'Chase Operating Reserve', 'Bank', 'Savings', 'Asset', 'cash', ['Operating Reserve']],
  [3, 'Accounts Receivable (A/R)', 'Accounts Receivable', 'AccountsReceivable', 'Asset', 'operating', []],
  [4, 'Stripe Clearing', 'Other Current Asset', 'OtherCurrentAssets', 'Asset', 'operating', []],
  [5, 'Additional Paid-in Capital', 'Equity', 'PaidInCapitalOrSurplus', 'Equity', 'financing', []],
  [6, "Owner's Equity", 'Equity', 'OwnersEquity', 'Equity', 'financing', []],
  [7, 'Subscription Revenue', 'Income', 'ServiceFeeIncome', 'Revenue', 'operating', []],
  [
    8,
    'Cloud Infrastructure',
    'Cost of Goods Sold',
    'SuppliesMaterialsCogs',
    'Expense',
    'operating',
    ['Cost of Goods Sold:Cloud Infrastructure'],
  ],
  [9, 'Payroll', 'Expense', 'PayrollExpenses', 'Expense', 'operating', ['Payroll Expenses:Wages']],
  [10, 'Payroll Taxes', 'Expense', 'PayrollExpenses', 'Expense', 'operating', ['Payroll Expenses:Taxes']],
  [11, 'Contractor Expense', 'Expense', 'CostOfLabor', 'Expense', 'operating', []],
  [
    12,
    'Software and Subscriptions',
    'Expense',
    'OfficeGeneralAdministrativeExpenses',
    'Expense',
    'operating',
    [],
  ],
  [13, 'Advertising and Marketing', 'Expense', 'AdvertisingPromotional', 'Expense', 'operating', []],
  [14, 'Rent or Lease', 'Expense', 'RentOrLeaseOfBuildings', 'Expense', 'operating', []],
  [
    15,
    'Accounting',
    'Expense',
    'LegalProfessionalFees',
    'Expense',
    'operating',
    ['Legal & Professional Fees:Accounting'],
  ],
  [
    16,
    'Legal',
    'Expense',
    'LegalProfessionalFees',
    'Expense',
    'operating',
    ['Legal & Professional Fees:Legal'],
  ],
  [17, 'Insurance', 'Expense', 'Insurance', 'Expense', 'operating', []],
  [18, 'Travel', 'Expense', 'Travel', 'Expense', 'operating', []],
  [19, 'Employee Reimbursements', 'Expense', 'OtherMiscellaneousServiceCost', 'Expense', 'operating', []],
  [
    20,
    'Equipment',
    'Expense',
    'OtherMiscellaneousServiceCost',
    'Expense',
    'operating',
    ['Equipment Expense'],
  ],
  [
    21,
    'Customer Refunds',
    'Expense',
    'OtherMiscellaneousServiceCost',
    'Expense',
    'operating',
    ['Sales Returns and Allowances'],
  ],
  [22, 'Stripe Processing Fees', 'Expense', 'BankCharges', 'Expense', 'operating', []],
  [23, 'Uncategorized Expense', 'Expense', 'OtherMiscellaneousServiceCost', 'Expense', 'operating', []],
  [24, 'Interest Income', 'Other Income', 'InterestEarned', 'Revenue', 'operating', []],
  // A deposit filed against A/R that A/R's own section never lists (the $5,000 of 13 Feb 2026): its
  // other side is kept apart, so A/R's exported running balance stays as it is (notes.md).
  [
    25,
    'Accounts Receivable (not in the A/R section)',
    'Accounts Receivable',
    'AccountsReceivable',
    'Asset',
    'operating',
    [],
  ],
];
const ACCOUNTS = ACCOUNT_ROWS.map(([sourceId, name, type, subType, classification, cls, aliases]) => ({
  sourceId,
  name,
  type,
  subType,
  classification,
  cls,
  aliases,
}));
const accountByName = new Map();
for (const a of ACCOUNTS) for (const name of [a.name, ...a.aliases]) accountByName.set(name, a);
const accountId = (sourceId) => `qb:account:${sourceId}`;
function account(name) {
  const a = accountByName.get(name);
  if (!a) throw new Error(`Unknown account in the export: "${name}"`);
  return a;
}
const debitNormal = (a) => a.classification === 'Asset' || a.classification === 'Expense';

// ---------------------------------------------------------------- counterparties

// The export has names but no IDs. A line's vendor is the payee its bank description names, so the
// two spellings of one payee (`APPLE STORE` and `Online ACH Payment To Apple Store`) are one vendor, as
// they would be in QuickBooks (notes.md, "Vendors"). Lines with no payee (financing, transfers,
// interest, the founder's reimbursement) have none.
const VENDORS = [
  [101, 'Industrious', /INDUSTRIOUS/i],
  [102, 'Amazon Web Services', /AMZN WEB SERVICES/i],
  [103, 'Google Workspace', /GOOGLE WORKSPACE/i],
  [104, 'GitHub', /GITHUB/i],
  [105, 'Slack', /SLACK/i],
  [106, 'HubSpot', /HUBSPOT/i],
  [107, 'Blue Peak Engineering', /BLUE PEAK ENGINEERING/i],
  [108, 'LinkedIn Ads', /LINKEDIN ADS/i],
  [109, 'Gusto', /GUSTO/i],
  [110, 'LedgerWorks CPA', /LEDGERWORKS CPA/i],
  [111, 'Cooley LLP', /COOLEY LLP/i],
  [112, 'Delta Air Lines', /DELTA AIR LINES/i],
  [113, 'Vantage Insurance', /VANTAGE INSURANCE/i],
  [114, 'Apple Store', /APPLE STORE/i],
  [115, 'SaaS North', /SAAS NORTH/i],
  [116, 'Regus Management', /REGUS MANAGEMENT/i],
  [117, 'Brex', /BREX CARD/i],
  [118, 'Designli', /DESIGNLI/i],
  [119, 'Stripe', /^STRIPE (PAYOUT|PROCESSING FEE)/i],
];

// ---------------------------------------------------------------- the QuickBooks export

/** The Transaction Detail by Account report, section by section. */
function readSections() {
  const sections = new Map();
  let current = null;
  for (const r of read(TDA)) {
    const [first, date, type, num, name, description, split, amount, balance] = r;
    if (first && !date) {
      current = first.startsWith('Total') ? null : first;
      if (current && accountByName.has(current)) sections.set(current, []);
      else current = null;
      continue;
    }
    if (!current || !date || date === 'Transaction date') continue;
    const list = sections.get(current);
    const previous = list.length > 0 ? list[list.length - 1].balance : 0;
    const row = {
      section: current,
      position: list.length + 1,
      date: fromMdy(date),
      type,
      num,
      name,
      description,
      split,
      amount: toCents(amount),
      balance: toCents(balance),
    };
    // What the line really moved: the change in the running balance. The Amount column is kept as
    // exported; this is used only to pair each line with its other side.
    row.trueAmount = row.balance - previous;
    row.used = false;
    list.push(row);
  }
  return sections;
}

/** The fields every canonical row carries, first and in the practice company's order. */
const canonicalRow = ({ id, source, source_id, raw_ref, ...rest }) => ({
  id,
  company_id: COMPANY_ID,
  source,
  source_id,
  currency: 'usd',
  raw_ref,
  version: 1,
  deleted_at: null,
  ...rest,
});

export function generate() {
  const sections = readSections();
  const counterpartiesById = new Map();
  const customerIdByName = new Map();

  // QuickBooks customers: the Stripe customers, in Stripe's order.
  const subscriptionsCsv = readTable('stripe-subscriptions.csv');
  for (const s of subscriptionsCsv) {
    if (customerIdByName.has(s['Customer Name'])) continue;
    const sourceId = String(200 + Number(s['Customer ID'].replace(/\D/g, '')));
    customerIdByName.set(s['Customer Name'], `qb:customer:${sourceId}`);
  }
  const vendorOf = (text) => {
    if (/^STRIPE REFUND /i.test(text)) {
      const name = [...customerIdByName.keys()].find((n) => text.toUpperCase().endsWith(n.toUpperCase()));
      return name ? useCustomer(name) : null;
    }
    const v = VENDORS.find(([, , re]) => re.test(text));
    if (!v) return null;
    const id = `qb:vendor:${v[0]}`;
    counterpartiesById.set(id, counterparty('vendor', String(v[0]), v[1], 'vendor'));
    return id;
  };
  const useCustomer = (name) => {
    const id = customerIdByName.get(name);
    if (!id) throw new Error(`Unknown customer: ${name}`);
    counterpartiesById.set(id, counterparty('customer', id.split(':')[2], name, 'customer'));
    return id;
  };

  // ------------------------------------------------ transactions
  const txns = []; // { key, type, date, lines: [{ row | rebuilt }] }
  const takeMirror = (sectionName, date, splitAccount, amount) => {
    const list = sections.get(sectionName) ?? [];
    const found = list.filter(
      (r) => !r.used && r.date === date && account(r.split) === splitAccount && r.trueAmount === amount,
    );
    if (found.length !== 1)
      throw new Error(
        `${found.length} other sides for ${sectionName} ${date} ${amount} (split ${splitAccount.name})`,
      );
    found[0].used = true;
    return found[0];
  };
  /** The other side of a line whose account the export shows no section for, rebuilt from the line. */
  const rebuilt = (otherAccount, from) => {
    const fromAccount = account(from.section);
    const debit = debitNormal(fromAccount) ? from.trueAmount : -from.trueAmount;
    return { rebuiltFor: from, account: otherAccount, amount: debitNormal(otherAccount) ? -debit : debit };
  };

  for (const bankName of ['Mercury Checking', 'Chase Operating Reserve']) {
    const bank = account(bankName);
    const prefix = bankName.startsWith('Mercury') ? 'mercury' : 'chase';
    for (const row of sections.get(bankName)) {
      if (row.used) continue;
      row.used = true;
      // The export files every Stripe payout against A/R, but A/R's own section never shows them: its
      // payments already moved the money to Stripe Clearing. The payout empties Stripe Clearing.
      const split = row.name === 'Stripe payout' ? account('Stripe Clearing') : account(row.split);
      const txn = { key: `${prefix}-${row.num}`, type: row.type, date: row.date, lines: [{ row }] };
      if (split.cls === 'cash') {
        const other = (sections.get(split.name) ?? []).filter(
          (r) =>
            !r.used && r.date === row.date && account(r.split) === bank && r.trueAmount === -row.trueAmount,
        );
        if (other.length === 1) {
          other[0].used = true;
          txn.lines.push({ row: other[0] });
        }
        // A transfer with no other side stays one-sided (notes.md: the $25,000 of 28 Jul 2026).
        txn.type = 'Transfer';
      } else if (split.name === 'Accounts Receivable (A/R)') {
        txn.lines.push(rebuilt(account('Accounts Receivable (not in the A/R section)'), row));
      } else if (sections.has(split.name)) {
        txn.lines.push({ row: takeMirror(split.name, row.date, bank, -row.trueAmount) });
      } else {
        txn.lines.push(rebuilt(split, row));
      }
      txn.counterparty = vendorOf(row.description);
      txns.push(txn);
    }
  }

  // Invoices (A/R and Subscription Revenue), payments (A/R and Stripe Clearing), fees (Stripe
  // Processing Fees and Stripe Clearing). None of them touches a bank.
  for (const row of sections.get('Accounts Receivable (A/R)')) {
    if (row.used) continue;
    row.used = true;
    const customer = useCustomer(row.name);
    if (row.type === 'Invoice') {
      const revenue = sections.get('Subscription Revenue').filter((r) => !r.used && r.num === row.num);
      if (revenue.length !== 1) throw new Error(`No revenue line for invoice ${row.num}`);
      revenue[0].used = true;
      txns.push({
        key: `invoice-${row.num}`,
        type: 'Invoice',
        date: row.date,
        counterparty: customer,
        lines: [{ row }, { row: revenue[0] }],
      });
    } else if (row.type === 'Payment') {
      txns.push({
        key: `payment-${row.num}`,
        type: 'Payment',
        date: row.date,
        counterparty: customer,
        lines: [{ row }, rebuilt(account(row.split), row)],
      });
    } else throw new Error(`Unexpected A/R line type ${row.type}`);
  }
  for (const row of sections.get('Stripe Processing Fees')) {
    row.used = true;
    txns.push({
      key: `fee-${row.num}`,
      type: row.type,
      date: row.date,
      counterparty: vendorOf('STRIPE PROCESSING FEE'),
      lines: [{ row }, rebuilt(account(row.split), row)],
    });
  }
  for (const [name, list] of sections)
    for (const r of list) if (!r.used) throw new Error(`Line left over: ${name} #${r.position}`);

  // ------------------------------------------------ ledger lines
  const ledgerLines = [];
  const rebuiltByAccount = new Map();
  for (const txn of txns) {
    const counts = new Map();
    for (const line of txn.lines) {
      const a = line.row ? account(line.row.section) : line.account;
      const n = (counts.get(a.sourceId) ?? 0) + 1;
      counts.set(a.sourceId, n);
      const sourceId = `${txn.key}:${a.sourceId}:${n}`;
      const origin = line.row ?? line.rebuiltFor;
      const out = canonicalRow({
        id: `qb:line:${sourceId}`,
        source: 'quickbooks',
        source_id: sourceId,
        raw_ref: `source/${TDA}#${origin.section}:${origin.position}${line.row ? '' : ' (other side, rebuilt)'}`,
        txn_id: `qb:txn:${txn.key}`,
        txn_type: txn.type,
        txn_date: txn.date,
        doc_number: line.row ? line.row.num || null : null,
        account_id: accountId(a.sourceId),
        amount_cents: line.row ? line.row.amount : line.amount,
        balance_cents: line.row ? line.row.balance : 0,
        line_order: line.row ? line.row.position : 0,
        counterparty_id: txn.counterparty ?? null,
        memo: origin.description || null,
        basis: 'accrual',
        is_opening_balance: false,
      });
      ledgerLines.push(out);
      if (!line.row) {
        const list = rebuiltByAccount.get(a.sourceId) ?? [];
        list.push(out);
        rebuiltByAccount.set(a.sourceId, list);
      }
    }
  }
  // Rebuilt accounts carry their own running balance, in date order (then the order built).
  for (const list of rebuiltByAccount.values()) {
    let balance = 0;
    list
      .map((line, i) => ({ line, i }))
      .sort((x, y) =>
        x.line.txn_date < y.line.txn_date ? -1 : x.line.txn_date > y.line.txn_date ? 1 : x.i - y.i,
      )
      .forEach(({ line }, position) => {
        balance += line.amount_cents;
        line.balance_cents = balance;
        line.line_order = position + 1;
      });
  }

  const accounts = ACCOUNTS.map(({ sourceId, name, type, subType, classification, cls }) =>
    canonicalRow({
      id: accountId(sourceId),
      source: 'quickbooks',
      source_id: String(sourceId),
      raw_ref: sections.has(name) ? `source/${TDA}#${name}` : `source/${TDA} (named in Split only)`,
      name,
      fully_qualified_name: name,
      account_type: type,
      account_sub_type: subType,
      classification,
      parent_id: null,
      cash_flow_class: cls,
      is_bank: cls === 'cash',
      bank_needs_confirmation: false,
      is_uncategorised: name === 'Uncategorized Expense',
      active: true,
    }),
  );

  // ------------------------------------------------ QuickBooks' own profit and loss totals
  const pnlRows = read(PNL);
  const header = pnlRows.find((r) => r[1] === 'Aug 2025');
  const months = header.slice(1).filter((h) => /^[A-Z][a-z]{2} \d{4}$/.test(h));
  const monthKey = (label) => {
    const n = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(label.slice(0, 3)) / 3 + 1;
    return `${label.slice(4)}-${String(n).padStart(2, '0')}`;
  };
  const REPORT_ROWS = {
    'Total for Income': 'total_income',
    'Total for Cost of Goods Sold': 'total_cogs',
    'Total for Expenses': 'total_expenses',
    'Total for Other Income': 'total_other_income',
    'Net Income': 'net_income',
  };
  const reportTotals = [];
  for (const r of pnlRows) {
    const rowKey = REPORT_ROWS[r[0]];
    if (!rowKey) continue;
    months.forEach((label, i) => {
      const month = monthKey(label);
      reportTotals.push(
        canonicalRow({
          id: `qb:report:ProfitAndLoss:${month}:${rowKey}`,
          source: 'quickbooks',
          source_id: `ProfitAndLoss:${month}:${rowKey}`,
          raw_ref: `source/${PNL}#${r[0]}`,
          report: 'ProfitAndLoss',
          month,
          row_key: rowKey,
          account_id: null,
          amount_cents: toCents(r[i + 1]),
          basis: 'accrual',
        }),
      );
    });
  }

  // ------------------------------------------------ Stripe
  const stripe = (kind, sourceId, file, extra) =>
    canonicalRow({
      id: `stripe:${kind}:${sourceId}`,
      source: 'stripe',
      source_id: sourceId,
      raw_ref: `source/${file}#${sourceId}`,
      livemode: false, // every Northstar Stripe record is test mode (Mode = Test)
      ...extra,
    });
  const products = readTable('stripe-products.csv').map((p) =>
    stripe('product', p.id, 'stripe-products.csv', { name: p.Name }),
  );
  const customers = [];
  const prices = new Map();
  for (const s of subscriptionsCsv) {
    if (!customers.some((c) => c.source_id === s['Customer ID']))
      customers.push(
        stripe('customer', s['Customer ID'], 'stripe-subscriptions.csv', {
          raw_ref: `source/stripe-subscriptions.csv#${s.id}`,
          name: s['Customer Name'],
          created_date: dayOf(s['Created (UTC)']),
        }),
      );
    if (!prices.has(s.Plan))
      prices.set(
        s.Plan,
        stripe('price', s.Plan, 'stripe-subscriptions.csv', {
          raw_ref: `source/stripe-subscriptions.csv#${s.id}`,
          product_id: `stripe:product:${s['Product ID']}`,
          unit_amount_cents: toCents(s.Amount),
          price_type: 'recurring',
          interval: s.Interval,
          interval_count: 1,
        }),
      );
  }
  const subscriptions = subscriptionsCsv.map((s) =>
    stripe('subscription', s.id, 'stripe-subscriptions.csv', {
      customer_id: `stripe:customer:${s['Customer ID']}`,
      status: s.Status,
      price_id: `stripe:price:${s.Plan}`,
      quantity: Number(s.Quantity),
      start_date: dayOf(s['Start Date (UTC)']),
      canceled_date: dayOf(s['Canceled At (UTC)']),
      ended_date: dayOf(s['Ended At (UTC)']),
      discount_percent_off: null,
    }),
  );
  const subById = new Map(subscriptionsCsv.map((s) => [s.id, s]));
  const invoicesCsv = readTable('stripe-invoices.csv');
  const invoices = invoicesCsv.map((i) =>
    stripe('invoice', i.id, 'stripe-invoices.csv', {
      customer_id: `stripe:customer:${i.Customer}`,
      subscription_id: i.Subscription ? `stripe:subscription:${i.Subscription}` : null,
      number: i.Number || null,
      status: i.Status,
      invoice_date: dayOf(i['Date (UTC)']),
      paid_date: dayOf(i['Paid At (UTC)']),
      subtotal_cents: toCents(i.Subtotal),
      discount_cents: toCents(i['Total Discount Amount'] || '0'),
      tax_cents: toCents(i.Tax || '0'),
      total_cents: toCents(i.Total),
    }),
  );
  // The invoices export has no line items: each invoice gets one subscription line for its subtotal,
  // over the invoice's line-item period, on its subscription's plan (notes.md, "Stripe").
  const invoiceLines = invoicesCsv.map((i) => {
    const s = subById.get(i.Subscription);
    if (!s) throw new Error(`Invoice ${i.id} has no subscription`);
    const amount = toCents(i.Subtotal);
    const discount = toCents(i['Total Discount Amount'] || '0');
    return stripe('il', `${i.id}-1`, 'stripe-invoices.csv', {
      raw_ref: `source/stripe-invoices.csv#${i.id} (one line, rebuilt from the invoice)`,
      invoice_id: `stripe:invoice:${i.id}`,
      customer_id: `stripe:customer:${i.Customer}`,
      subscription_id: `stripe:subscription:${i.Subscription}`,
      price_id: `stripe:price:${s.Plan}`,
      product_id: `stripe:product:${s['Product ID']}`,
      line_type: 'subscription',
      is_recurring: true,
      proration: false,
      quantity: Number(s.Quantity),
      amount_cents: amount,
      discount_cents: discount,
      amount_net_cents: amount - discount,
      period_start_date: dayOf(i['Minimum Line Item Period Start (UTC)']),
      period_end_date: dayOf(i['Maximum Line Item Period End (UTC)']),
      interval: s.Interval,
      interval_count: 1,
    });
  });

  const STATUS = { Paid: 'succeeded', 'Partially refunded': 'succeeded', Failed: 'failed' };
  const paymentsCsv = readTable('stripe-unified-payments.csv');
  const charges = [];
  const refunds = [];
  const balanceTransactions = [];
  const payoutIdForMonth = new Map();
  const payouts = [];
  const recordLinks = [];
  for (const txn of txns.filter((t) => t.lines[0].row?.name === 'Stripe payout')) {
    const row = txn.lines[0].row;
    const po = /po_\w+/.exec(row.description)[0];
    payoutIdForMonth.set(row.date.slice(0, 7), `stripe:payout:${po}`);
    payouts.push(
      stripe('payout', po, TDA, {
        raw_ref: `source/${TDA}#${row.section}:${row.position}`,
        amount_cents: row.trueAmount,
        status: 'paid',
        created_date: row.date,
        arrival_date: row.date,
      }),
    );
    recordLinks.push({
      id: `link:payout:${po}`,
      company_id: COMPANY_ID,
      kind: 'stripe_payout_bank_deposit',
      stripe_payout_id: `stripe:payout:${po}`,
      qb_txn_id: `qb:txn:${txn.key}`,
    });
  }
  const bt = (sourceId, extra) =>
    balanceTransactions.push(stripe('bt', sourceId, 'stripe-unified-payments.csv', extra));
  for (const p of paymentsCsv) {
    // The one failed attempt has no charge ID in the export; it is filed under its payment intent.
    const sourceId = p.id || p['PaymentIntent ID'];
    const status = STATUS[p.Status];
    if (!status) throw new Error(`Unknown payment status ${p.Status}`);
    const date = dayOf(p['Created date (UTC)']);
    const charge = stripe('charge', sourceId, 'stripe-unified-payments.csv', {
      customer_id: p['Customer ID'] ? `stripe:customer:${p['Customer ID']}` : null,
      invoice_id: p['Invoice ID'] ? `stripe:invoice:${p['Invoice ID']}` : null,
      amount_cents: toCents(p.Amount),
      amount_refunded_cents: toCents(p['Amount Refunded'] || '0'),
      status,
      charge_date: date,
      failure_code: p['Decline Reason'] || null,
    });
    charges.push(charge);
    if (status !== 'succeeded') continue;
    const fee = toCents(p.Fee);
    bt(`txn_${sourceId}`, {
      type: 'charge',
      amount_cents: charge.amount_cents,
      fee_cents: fee,
      net_cents: charge.amount_cents - fee,
      created_date: date,
      available_on_date: date,
      source_object_id: charge.id,
      payout_id: payoutIdForMonth.get(date.slice(0, 7)) ?? null,
    });
    if (charge.amount_refunded_cents > 0) {
      // The export gives the refunded amount and date on the payment, not a refund ID.
      const refundDate = dayOf(p['Refunded date (UTC)']);
      const refund = stripe('refund', `${sourceId}-refund-1`, 'stripe-unified-payments.csv', {
        raw_ref: `source/stripe-unified-payments.csv#${sourceId} (Amount Refunded)`,
        charge_id: charge.id,
        amount_cents: charge.amount_refunded_cents,
        status: 'succeeded',
        refund_date: refundDate,
      });
      refunds.push(refund);
      bt(`txn_${sourceId}-refund-1`, {
        type: 'refund',
        amount_cents: -refund.amount_cents,
        fee_cents: 0,
        net_cents: -refund.amount_cents,
        created_date: refundDate,
        available_on_date: refundDate,
        source_object_id: refund.id,
        payout_id: payoutIdForMonth.get(refundDate.slice(0, 7)) ?? null,
      });
    }
  }
  for (const p of payouts)
    bt(`txn_${p.source_id}`, {
      raw_ref: p.raw_ref,
      type: 'payout',
      amount_cents: -p.amount_cents,
      fee_cents: 0,
      net_cents: -p.amount_cents,
      created_date: p.created_date,
      available_on_date: p.created_date,
      source_object_id: p.id,
      payout_id: p.id,
    });
  // The sample says each month's payout is that month's charges less fees and refunds. Check it.
  for (const p of payouts) {
    const net = balanceTransactions
      .filter((b) => b.payout_id === p.id && b.type !== 'payout')
      .reduce((s, b) => s + b.net_cents, 0);
    if (net !== p.amount_cents) throw new Error(`Payout ${p.source_id}: ${p.amount_cents} paid, ${net} owed`);
  }

  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return {
    company: {
      company_id: COMPANY_ID,
      name: COMPANY_NAME,
      currency: 'usd',
      // A test company: its Stripe records are all test mode, and a live company would ignore them.
      is_test_company: true,
      covered_from: COVERED_FROM,
      data_as_of: AS_OF,
    },
    qb_accounts: accounts,
    qb_ledger_lines: ledgerLines,
    qb_report_totals: reportTotals,
    counterparties: [...counterpartiesById.values()].sort(byId),
    stripe_customers: customers,
    stripe_products: products,
    stripe_prices: [...prices.values()],
    stripe_subscriptions: subscriptions,
    stripe_invoices: invoices,
    stripe_invoice_lines: invoiceLines,
    stripe_charges: charges,
    stripe_refunds: refunds,
    stripe_payouts: payouts,
    stripe_balance_transactions: balanceTransactions,
    record_links: recordLinks,
  };

  function counterparty(kind, sourceId, name, file) {
    return canonicalRow({
      id: `qb:${kind}:${sourceId}`,
      source: 'quickbooks',
      source_id: sourceId,
      raw_ref: `source/${TDA}#${file}:${name}`,
      kind,
      name,
    });
  }
}

/** Every canonical file's text, by file name (`qb_accounts.json`, …). */
export function renderFixtures() {
  return new Map(
    Object.entries(generate()).map(([name, rows]) => [`${name}.json`, `${JSON.stringify(rows, null, 2)}\n`]),
  );
}

/** Write every canonical file. Returns the file names written. */
export function writeFixtures(outDir = OUT_DIR) {
  const files = renderFixtures();
  if (existsSync(outDir)) rmSync(outDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  for (const [name, text] of files) writeFileSync(join(outDir, name), text);
  return [...files.keys()];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const written = writeFixtures();
  console.log(`Northstar: wrote ${written.length} files to fixtures/northstar/canonical/`);
}
