// Named facts (rules.md section 21, 5 Dec 2026) · money in by QuickBooks customer and cash by bank account.
// The figures in these tests are worked by hand from the rows each test posts (shown beside each post). The
// shape is the gap found on Sandbox Co, with made-up names: a customer whose sales receipts go straight into
// a bank account of the same name.
import { describe, expect, it } from 'vitest';
import { computeCore, coreResultRows, type ResultRow } from './index';
import { computeBurns, computeCash, computeCustomerYear, NO_CUSTOMER } from './ledger';
import { ACCOUNTS, account, counterparty, inputs, ledger } from './test/builders';
import { loadFixtures } from './test/load-fixtures';

const BAYVIEW_BANK = account('Bayview Operating', 'Bank');
const BOOKS = [...ACCOUNTS, BAYVIEW_BANK];
const NAMES = [
  counterparty('qb:customer:42', 'customer', 'Bayview Members'),
  counterparty('qb:customer:12', 'customer', 'Pier Nine'),
  counterparty('qb:customer:7', 'customer', 'Anchor Labs'),
  counterparty('qb:vendor:9', 'vendor', 'Harbour Rent'),
];
const JAN = ['2026-01'];

/** One January of the shapes that matter. */
function january() {
  const l = ledger(BOOKS);
  l.post('2026-01-10', { 'Bayview Operating': 36000, sales: 36000 }, 'qb:customer:42'); // receipt: 3_600_000
  l.post('2026-01-12', { checking: 9660, sales: 10000, fees: 340 }); // payout, no name: 966_000 to "no customer"
  l.post('2026-01-14', { checking: 50, rent: -50 }, 'qb:vendor:9'); // vendor refund: 5_000 to "no customer"
  l.post('2026-01-15', { checking: 50000, equity: 50000 }, 'qb:customer:42'); // investment: financing, not money in
  const two = l.post('2026-01-18', { checking: 1200, sales: 1200 }, 'qb:customer:12'); // names two customers…
  l.lines.find((x) => x.txn_id === two && x.account_id === 'qb:account:sales')!.counterparty_id =
    'qb:customer:7'; // …so it goes to the lowest ID, qb:customer:7: 120_000
  l.post('2026-01-20', { checking: 500, sales: 500 }, 'qb:customer:42', { currency: 'eur' }); // not USD: left out
  l.post('2026-01-22', { card: 80, hosting: 80 }, 'qb:customer:42'); // a card purchase: money out
  return l.lines;
}

describe('money in by customer (rules.md 21)', () => {
  const b = computeBurns(BOOKS, january(), JAN, NAMES)['2026-01']!;

  it('files each transaction’s money in under the customer it names, by ID with the name shown', () => {
    expect(b.cashRevenueByCustomer.map((c) => [c.counterparty_id, c.name, c.value])).toEqual([
      [null, NO_CUSTOMER, 971_000],
      ['qb:customer:7', 'Anchor Labs', 120_000],
      ['qb:customer:42', 'Bayview Members', 3_600_000],
    ]);
  });

  it('adds up exactly to Cash Revenue, with every row behind it', () => {
    const total = b.cashRevenueByCustomer.reduce((a, c) => a + c.value, 0);
    expect(total).toBe(b.cashRevenue.value);
    expect(total).toBe(4_691_000);
    expect(b.cashRevenueByCustomer.flatMap((c) => c.sources).sort()).toEqual(
      [...b.cashRevenue.sources].sort(),
    );
  });

  it('files everything under "no customer" when no names are given', () => {
    const plain = computeBurns(BOOKS, january(), JAN)['2026-01']!;
    expect(plain.cashRevenueByCustomer).toEqual([
      expect.objectContaining({ counterparty_id: null, value: plain.cashRevenue.value }),
    ]);
  });

  it('adds up the latest twelve complete months for the yearly total, never more', () => {
    const l = ledger(BOOKS);
    const months: string[] = [];
    for (let i = 0; i < 14; i += 1) {
      const month = `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
      months.push(month);
      l.post(`${month}-10`, { 'Bayview Operating': 100 * (i + 1), sales: 100 * (i + 1) }, 'qb:customer:42');
    }
    const year = computeCustomerYear(months, computeBurns(BOOKS, l.lines, months, NAMES));
    expect(year.months).toEqual(months.slice(2));
    // Months 3 to 14: $300 + $400 + … + $1,400 = $10,200.
    expect(year.byCustomer).toEqual([
      expect.objectContaining({ counterparty_id: 'qb:customer:42', value: 1_020_000 }),
    ]);
    expect(year.byCustomer[0]!.sources).toHaveLength(12);
  });
});

describe('cash by bank account (rules.md 21)', () => {
  const cash = computeCash(BOOKS, january(), '2026-01-31', JAN);

  it('gives each bank account’s balance with its name, adding up to the month-end cash', () => {
    // Checking: 9,660 + 50 + 50,000 + 1,200 = $60,910 (the euro line is left out). Savings has no line yet.
    expect(cash.monthEndByAccount['2026-01']!.map((a) => [a.account_id, a.name, a.balance_cents])).toEqual([
      ['qb:account:checking', 'checking', 6_091_000],
      ['qb:account:Bayview Operating', 'Bayview Operating', 3_600_000],
    ]);
    expect(cash.monthEnd['2026-01']!.value).toBe(9_691_000);
    expect(cash.byAccount.map((a) => a.name)).toEqual(['checking', 'Bayview Operating']);
  });
});

describe('the saved rows (rules.md 21)', () => {
  const lines = (() => {
    const l = ledger(BOOKS);
    for (const m of ['01', '02', '03', '04', '05', '06'])
      l.post(`2026-${m}-10`, { 'Bayview Operating': 36000, sales: 36000 }, 'qb:customer:42');
    return l.lines;
  })();
  const core = computeCore(inputs({ accounts: BOOKS, ledgerLines: lines, counterparties: NAMES }), {
    asOf: '2026-06-30',
  });
  const rows = coreResultRows(core);
  const find = (metric: string, period: string) =>
    rows.find((r) => r.metric === metric && r.period === period);

  it('saves a customer’s money in each month and over the year, by ID with the name as the label', () => {
    expect(find('cash_revenue_by_customer:qb:customer:42', '2026-06')).toMatchObject({
      value: 3_600_000,
      unit: 'cents',
      label: 'Bayview Members',
    });
    // Six complete months of history, so the yearly total covers six: 6 × $36,000.
    expect(find('cash_revenue_12m_months', 'as-of')).toMatchObject({ value: 6, unit: 'count' });
    expect(find('cash_revenue_by_customer_12m:qb:customer:42', 'as-of')).toMatchObject({
      value: 21_600_000,
      label: 'Bayview Members',
    });
  });

  it('saves each bank account’s balance at month-end and on the as-of date', () => {
    expect(find('cash_month_end_by_account:qb:account:Bayview Operating', '2026-03')).toMatchObject({
      value: 10_800_000,
      label: 'Bayview Operating',
    });
    expect(find('available_cash_by_account:qb:account:Bayview Operating', 'as-of')).toMatchObject({
      value: 21_600_000,
      label: 'Bayview Operating',
    });
  });
});

/** Sum a keyed family's rows per period. */
function sums(rows: ResultRow[], prefix: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows)
    if (r.metric.startsWith(prefix)) out.set(r.period, (out.get(r.period) ?? 0) + (r.value ?? 0));
  return out;
}

for (const name of ['practice-company', 'northstar'] as const) {
  describe(`the new families tie out to the totals (${name})`, () => {
    const data = loadFixtures(name);
    const rows = coreResultRows(computeCore(data, { asOf: data.company.data_as_of }));
    const value = (metric: string, period: string) =>
      rows.find((r) => r.metric === metric && r.period === period && r.scenario === '')!.value;
    const months = rows.filter((r) => r.metric === 'cash_month_end').map((r) => r.period);

    it('money in by customer adds up to Cash Revenue every month', () => {
      const byCustomer = sums(rows, 'cash_revenue_by_customer:');
      for (const m of months) expect(byCustomer.get(m) ?? 0).toBe(value('cash_revenue', m));
    });

    it('the bank accounts add up to month-end cash and to cash today', () => {
      const monthEnd = sums(rows, 'cash_month_end_by_account:');
      for (const m of months) expect(monthEnd.get(m) ?? 0).toBe(value('cash_month_end', m));
      expect(sums(rows, 'available_cash_by_account:').get('as-of') ?? 0).toBe(
        value('available_cash', 'as-of'),
      );
    });

    it('the yearly totals add up to Cash Revenue over the months they cover', () => {
      const covered = months.slice(-(value('cash_revenue_12m_months', 'as-of') as number));
      const expected = covered.reduce((a, m) => a + (value('cash_revenue', m) as number), 0);
      expect(sums(rows, 'cash_revenue_by_customer_12m:').get('as-of') ?? 0).toBe(expected);
    });
  });
}
