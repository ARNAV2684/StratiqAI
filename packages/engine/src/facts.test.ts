// S8.8.4–S8.8.6 · The competitor-study facts on small made-up companies with planted moves (Arnav,
// 30 Nov 2026: "Answer key + made-up cases"). Every expected figure is worked by hand in the comments.
import { describe, expect, it } from 'vitest';
import { computeCore, computeTrackRecord } from './index';
import { inputs, invoiceWithLine, ledger, subscription } from './test/builders';

/** Spending in May and June 2026, by vendor (dollars). "No vendor" spends $5,000 in June only. */
const SPEND: [vendor: string, account: string, may: number, june: number][] = [
  ['qb:vendor:1', 'rent', 1000, 1000], // no change: not a mover
  ['qb:vendor:2', 'ads', 500, 2500], // +2,000: the largest
  ['qb:vendor:3', 'hosting', 1200, 0], // −1,200
  ['qb:vendor:4', 'ads', 0, 1500], // +1,500, nothing the month before: no share
  ['qb:vendor:5', 'ads', 300, 400], // +100: fifth by size, left out
  ['qb:vendor:6', 'rent', 800, 1000], // +200, ties with vendor 7: the lower ID is kept
  ['qb:vendor:7', 'rent', 100, 300], // +200
];

function spendingCompany(asOf: string) {
  const { lines, post } = ledger();
  for (const [vendor, account, may, june] of SPEND) {
    if (may) post('2026-05-10', { checking: -may, [account]: may }, vendor);
    if (june) post('2026-06-10', { checking: -june, [account]: june }, vendor);
  }
  post('2026-06-20', { checking: -5000, rent: 5000 });
  return inputs({
    ledgerLines: lines,
    company: { ...inputs().company, data_as_of: asOf },
  });
}

describe('insight facts on planted movers (S8.8.4)', () => {
  it('spending: June against May, the top 4 vendors by the size of their change', () => {
    const run = computeCore(spendingCompany('2026-06-30'), { asOf: '2026-06-30' });
    const spending = run.insights.spending!;
    // Gross Burn: May 1,000 + 500 + 1,200 + 300 + 800 + 100 = 3,900; June 1,000 + 2,500 + 1,500 + 400
    // + 1,000 + 300 + 5,000 (no vendor) = 11,700. Change +7,800, 200% of May.
    expect(spending).toMatchObject({
      period: '2026-06',
      previousPeriod: '2026-05',
      total: 1_170_000,
      previousTotal: 390_000,
      change: 780_000,
      changeBp: 20_000,
      inFlight: false,
    });
    expect(spending.movers.map((m) => [m.rank, m.id, m.previous, m.current, m.change, m.changeBp])).toEqual([
      [1, 'qb:vendor:2', 50_000, 250_000, 200_000, 40_000],
      [2, 'qb:vendor:4', 0, 150_000, 150_000, null],
      [3, 'qb:vendor:3', 120_000, 0, -120_000, -10_000],
      [4, 'qb:vendor:6', 80_000, 100_000, 20_000, 2_500],
    ]);
  });

  it('revenue: the month under way against the last complete month, marked in flight', () => {
    // Customer A pays $100 for June and $150 for July; customer B starts in July at $80.
    const a = subscription('sub_a', 'cus_a', '2026-06-01');
    const b = subscription('sub_b', 'cus_b', '2026-07-01');
    const invoices = [
      invoiceWithLine('in_a6', a, 'cus_a', '2026-06-01', {
        amount_net_cents: 10_000,
        period_start_date: '2026-06-01',
        period_end_date: '2026-07-01',
      }),
      invoiceWithLine('in_a7', a, 'cus_a', '2026-07-01', {
        amount_net_cents: 15_000,
        period_start_date: '2026-07-01',
        period_end_date: '2026-08-01',
      }),
      invoiceWithLine('in_b7', b, 'cus_b', '2026-07-01', {
        amount_net_cents: 8_000,
        period_start_date: '2026-07-01',
        period_end_date: '2026-08-01',
      }),
    ];
    const company = {
      ...spendingCompany('2026-07-15'),
      stripeSubscriptions: [a, b],
      stripeInvoices: invoices.map((i) => i.invoice),
      stripeInvoiceLines: invoices.map((i) => i.line),
    };
    const run = computeCore(company, { asOf: '2026-07-15' });
    // MRR: June-end $100; July to date $150 + $80 = $230. Change +$130, 130% of June.
    expect(run.insights.revenue).toMatchObject({
      period: '2026-07',
      previousPeriod: '2026-06',
      total: 23_000,
      previousTotal: 10_000,
      change: 13_000,
      changeBp: 13_000,
      inFlight: true,
    });
    expect(run.insights.revenue!.movers.map((m) => [m.rank, m.id, m.change, m.changeBp])).toEqual([
      [1, 'stripe:customer:cus_b', 8_000, null],
      [2, 'stripe:customer:cus_a', 5_000, 5_000],
    ]);
    // Spending still compares the last two complete months.
    expect(run.insights.spending).toMatchObject({ period: '2026-06', previousPeriod: '2026-05' });
  });

  it('has no insight before there are two months to compare', () => {
    const run = computeCore(spendingCompany('2026-01-31'), { asOf: '2026-01-31' });
    expect(run.insights).toEqual({ spending: null, revenue: null });
  });
});

describe('good-news facts on planted moves (S8.8.5)', () => {
  // As of 30 June 2026: June against May.
  const sub = (id: string, customer: string) => subscription(id, customer, '2026-05-01');
  const line = (
    id: string,
    customer: string,
    date: string,
    cents: number,
    product: string,
    start: string,
    end: string,
    extra: Record<string, unknown> = {},
    invoice: Record<string, unknown> = {},
  ) =>
    invoiceWithLine(
      id,
      sub(`sub_${customer}`, customer),
      customer,
      date,
      {
        amount_net_cents: cents,
        period_start_date: start,
        period_end_date: end,
        product_id: `stripe:product:${product}`,
        ...extra,
      },
      invoice,
    );
  const yearly = { interval: 'year' as const, interval_count: 1 };
  const invoices = [
    // Plan p1: $100 in May, $300 in June (+$200, +200%).
    line('in_a5', 'cus_a', '2026-05-01', 10_000, 'p1', '2026-05-01', '2026-06-01'),
    line('in_a6', 'cus_a', '2026-06-01', 30_000, 'p1', '2026-06-01', '2026-07-01'),
    // Plan p2: new in June at $50.
    line('in_b6', 'cus_b', '2026-06-01', 5_000, 'p2', '2026-06-01', '2026-07-01'),
    // Plan p3: $80 to $40, a fall: not good news.
    line('in_c5', 'cus_c', '2026-05-01', 8_000, 'p3', '2026-05-01', '2026-06-01'),
    line('in_c6', 'cus_c', '2026-06-01', 4_000, 'p3', '2026-06-01', '2026-07-01'),
    // The annual plan: Y pays $1,200 for a year (MRR $100), Z $2,400 for two years (MRR $100), and W's
    // $600 invoice is still open (MRR $50, but no cash came in).
    line('in_y', 'cus_y', '2026-06-15', 120_000, 'annual', '2026-06-15', '2027-06-15', yearly),
    line('in_z', 'cus_z', '2026-06-20', 240_000, 'annual', '2026-06-20', '2028-06-20', {
      interval: 'year',
      interval_count: 2,
    }),
    line('in_w', 'cus_w', '2026-06-25', 60_000, 'annual', '2026-06-25', '2027-06-25', yearly, {
      status: 'open',
      paid_date: null,
    }),
  ];
  const company = {
    ...spendingCompany('2026-06-30'),
    stripeSubscriptions: ['cus_a', 'cus_b', 'cus_c', 'cus_y', 'cus_z', 'cus_w'].map((c) =>
      sub(`sub_${c}`, c),
    ),
    stripeInvoices: invoices.map((i) => i.invoice),
    stripeInvoiceLines: invoices.map((i) => i.line),
  };
  const run = computeCore(company, { asOf: '2026-06-30' });
  const kind = (k: string) => run.goodNews.find((g) => g.kind === k)!;
  const items = (k: string) => kind(k).items.map((i) => [i.rank, i.id, i.amount, i.amountBp]);

  it('plans growing: every plan whose MRR rose, largest first', () => {
    // The annual plan: 0 → $100 + $100 + $50 = $250. Plan p1 +$200 (+200%). Plan p2 +$50.
    expect(kind('plan_growing').period).toBe('2026-06');
    expect(items('plan_growing')).toEqual([
      [1, 'stripe:product:annual', 25_000, null],
      [2, 'stripe:product:p1', 20_000, 20_000],
      [3, 'stripe:product:p2', 5_000, null],
    ]);
  });

  it('costs falling: every vendor that spent less, the fall as a positive amount', () => {
    // From the spending above: only vendor 3 fell, $1,200 to nothing.
    expect(items('cost_falling')).toEqual([[1, 'qb:vendor:3', 120_000, 10_000]]);
  });

  it('annual plans bringing cash forward: paid yearly lines less one month of each', () => {
    // Z: $2,400 − $2,400 ÷ 24 = $2,300. Y: $1,200 − $100 = $1,100. W's invoice isn't paid.
    expect(kind('annual_cash_forward').period).toBe('2026-06');
    expect(items('annual_cash_forward')).toEqual([
      [1, 'stripe:customer:cus_z', 230_000, null],
      [2, 'stripe:customer:cus_y', 110_000, null],
    ]);
  });
});

describe('AI and cloud spend on planted vendors (S8.8.6)', () => {
  const VENDORS: [id: string, name: string, may: number, june: number][] = [
    ['qb:vendor:11', 'OpenAI', 120, 340], // AI
    ['qb:vendor:12', 'Amazon Web Services', 900, 950], // cloud
    ['qb:vendor:13', 'Azure OpenAI Service', 0, 75], // both names: AI wins
    ['qb:vendor:14', 'GCP-Hosting Ltd.', 40, 40], // "gcp" as a word after the dash: cloud
    ['qb:vendor:15', 'Strawsome Bakery', 60, 60], // "aws" only inside a word: not in the group
    ['qb:vendor:16', 'Lisbon Design Studio', 500, 500], // not in the group
  ];
  const { lines, post } = ledger();
  for (const [id, , may, june] of VENDORS) {
    if (may) post('2026-05-12', { checking: -may, hosting: may }, id);
    if (june) post('2026-06-12', { checking: -june, hosting: june }, id);
  }
  const counterparties = VENDORS.map(([id, name]) => ({
    id,
    company_id: 'test-co',
    source: 'quickbooks' as const,
    source_id: id,
    currency: 'usd',
    raw_ref: `test#${id}`,
    version: 1,
    deleted_at: null,
    kind: 'vendor' as const,
    name,
  }));
  const run = computeCore(inputs({ ledgerLines: lines, counterparties }), { asOf: '2026-06-30' });
  const month = (m: string) => run.aiCloudSpend.find((x) => x.month === m)!;

  it('groups vendors by name and adds up each month', () => {
    expect(month('2026-06').vendors.map((v) => [v.id, v.group, v.value])).toEqual([
      ['qb:vendor:11', 'ai', 34_000],
      ['qb:vendor:12', 'cloud', 95_000],
      ['qb:vendor:13', 'ai', 7_500],
      ['qb:vendor:14', 'cloud', 4_000],
    ]);
    // June: 340 + 950 + 75 + 40 = 1,405. May: 120 + 900 + 40 = 1,060 (Azure OpenAI spent nothing).
    expect(month('2026-06').total).toBe(140_500);
    expect(month('2026-05').total).toBe(106_000);
    expect(month('2026-05').vendors.map((v) => v.id)).toEqual([
      'qb:vendor:11',
      'qb:vendor:12',
      'qb:vendor:14',
    ]);
  });

  it('is zero in a month with no AI or cloud vendor, and changes no other number', () => {
    expect(month('2026-01')).toEqual({ month: '2026-01', vendors: [], total: 0 });
    // Gross Burn still counts every vendor: June 340 + 950 + 75 + 40 + 60 + 500.
    expect(run.pnl['2026-06']!.grossBurn.value).toBe(196_500);
  });
});

describe('the track record on made-up cash (S8.8.1)', () => {
  // Nine flat months: $1,000 in and $2,000 out each, so each call is month-end cash − 3 × $1,000. A call
  // needs a forecast, so 6 complete months up to it (ADR-0101): the first is June.
  const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09'].map((m) => `2026-${m}`);
  const history = MONTHS.map((month) => ({
    month,
    income: 100_000,
    grossBurn: 200_000,
    cashRevenue: 100_000,
    cashBurn: 200_000,
    financingOutflows: 0,
  }));
  const record = (june: number, september: number) =>
    computeTrackRecord(MONTHS, history, (m) => (m === '2026-06' ? june : m === '2026-09' ? september : 0));

  it('makes one call per month with 6 months behind it and a month three on: here only June, calling September', () => {
    const t = record(3_000_000, 2_700_000);
    expect(t.calls).toEqual([
      {
        month: '2026-06',
        targetMonth: '2026-09',
        projectedCash: 2_700_000,
        actualCash: 2_700_000,
        hit: true,
      },
    ]);
    expect(t.hits).toBe(1);
  });

  it('counts exactly 10% off as a hit, and a cent more as a miss', () => {
    // Called $27,000. $30,000 is $3,000 off: exactly 10% of it. $30,000.01 is $3,000.01 off, more than
    // 10% of $30,000.01 ($3,000.001).
    expect(record(3_000_000, 3_000_000).calls[0]!.hit).toBe(true);
    expect(record(3_000_000, 3_000_001).calls[0]!.hit).toBe(false);
  });

  it('when the bank held nothing, only an exact call is a hit', () => {
    expect(record(300_000, 0).calls[0]).toMatchObject({ projectedCash: 0, hit: true });
    expect(record(300_001, 0).calls[0]).toMatchObject({ projectedCash: 1, hit: false });
  });

  it('makes no call without a month three on', () => {
    expect(computeTrackRecord(MONTHS.slice(0, 8), history.slice(0, 8), () => 1)).toEqual({
      calls: [],
      hits: 0,
    });
  });

  it('makes no call from a month with fewer than 6 complete months behind it (ADR-0101)', () => {
    // January to May all have a month three on, but no forecast existed as of any of them.
    const calls = computeTrackRecord(MONTHS, history, () => 1).calls.map((c) => c.month);
    expect(calls).toEqual(['2026-06']);
  });
});
