// S8.8.4–S8.8.6 · The competitor-study facts on small made-up companies with planted moves (Arnav,
// 30 Nov 2026: "Answer key + made-up cases"). Every expected figure is worked by hand in the comments.
import { describe, expect, it } from 'vitest';
import { computeCore } from './index';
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
