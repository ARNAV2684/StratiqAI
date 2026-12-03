// S8.2.3, S8.2.4 · MRR from subscription invoice lines; ARR, churn and concentration.
import { describe, expect, it } from 'vitest';
import { mrrCalculator, mrrMovement, testModeIgnored } from './mrr';
import { inputs, invoiceWithLine, subscription } from './test/builders';
import type { StripeInvoice, StripeInvoiceLine, StripeSubscription } from './types';

function company(
  build: (
    add: (s: StripeSubscription, rows: { invoice: StripeInvoice; line: StripeInvoiceLine }[]) => void,
  ) => void,
  live = true,
) {
  const subs: StripeSubscription[] = [];
  const invoices: StripeInvoice[] = [];
  const lines: StripeInvoiceLine[] = [];
  build((s, rows) => {
    subs.push(s);
    for (const r of rows) {
      invoices.push(r.invoice);
      lines.push(r.line);
    }
  });
  const all = inputs({ stripeSubscriptions: subs, stripeInvoices: invoices, stripeInvoiceLines: lines });
  if (!live) all.company.is_test_company = true;
  return all;
}

const monthly = (
  id: string,
  sub: StripeSubscription,
  customer: string,
  month: string,
  cents: number,
  extra = {},
) =>
  invoiceWithLine(id, sub, customer, `${month}-16`, {
    amount_net_cents: cents,
    period_start_date: `${month}-16`,
    period_end_date: `${month === '2026-12' ? '2027-01' : `2026-${String(Number(month.slice(5)) + 1).padStart(2, '0')}`}-16`,
    ...extra,
  });

describe("MRR (owner's Q2)", () => {
  it('counts what was invoiced after discounts, not the list price', () => {
    const s = subscription('a', 'atlas', '2026-01-16');
    const c = company((add) =>
      add(s, [
        monthly('i1', s, 'atlas', '2026-01', 144_000, { amount_cents: 180_000, discount_cents: 36_000 }),
      ]),
    );
    expect(mrrCalculator(c)('2026-01-31').total).toBe(144_000);
  });

  it('divides an annual plan by 12 for each of the 12 months it covers', () => {
    const s = subscription('l', 'lumen', '2025-11-16');
    const c = company((add) =>
      add(s, [
        invoiceWithLine('i1', s, 'lumen', '2025-11-16', {
          amount_net_cents: 1_440_000,
          period_start_date: '2025-11-16',
          period_end_date: '2026-11-16',
          interval: 'year',
        }),
      ]),
    );
    const at = mrrCalculator(c);
    expect(at('2025-11-30').total).toBe(120_000);
    expect(at('2026-10-31').total).toBe(120_000);
    expect(at('2026-10-31').arr).toBe(1_440_000);
    expect(at('2026-11-30').total).toBe(0); // not renewed: a coverage gap, not a guess
    expect(at('2026-11-30').coverageGaps).toEqual([
      { subscription_id: s.id, reason: 'no_invoice_line', line_ids: [] },
    ]);
  });

  it('leaves out one-off lines, prorations, tax-only and void invoices', () => {
    const s = subscription('j', 'juniper', '2026-01-16');
    const c = company((add) =>
      add(s, [
        monthly('i1', s, 'juniper', '2026-01', 350_000),
        monthly('i2', s, 'juniper', '2026-01', 250_000, { line_type: 'invoiceitem', is_recurring: false }),
        monthly('i3', s, 'juniper', '2026-01', 9_000, { proration: true }),
        {
          ...monthly('i4', s, 'juniper', '2026-01', 350_000),
          invoice: { ...monthly('i4', s, 'juniper', '2026-01', 350_000).invoice, status: 'void' },
        },
      ]),
    );
    expect(mrrCalculator(c)('2026-01-31').total).toBe(350_000);
  });

  it('is not changed by a failed payment: an open invoice still counts', () => {
    const s = subscription('h', 'harbor', '2026-05-16');
    const row = monthly('i1', s, 'harbor', '2026-05', 90_000);
    row.invoice.status = 'open';
    row.invoice.paid_date = null;
    expect(mrrCalculator(company((add) => add(s, [row])))('2026-05-31').total).toBe(90_000);
  });

  it('is not changed when Stripe gives up collecting: an uncollectible invoice still counts while subscribed (ADR-0043, Arnav 19 Nov)', () => {
    const s = subscription('h', 'harbor', '2026-05-16');
    const row = monthly('i1', s, 'harbor', '2026-05', 90_000);
    row.invoice.status = 'uncollectible';
    row.invoice.paid_date = null;
    expect(mrrCalculator(company((add) => add(s, [row])))('2026-05-31').total).toBe(90_000);
  });

  it('respects a cancellation after the invoice was paid ($17,200, not $20,800)', () => {
    const s = subscription('i', 'ion', '2026-10-16', {
      status: 'canceled',
      canceled_date: '2026-11-16',
      ended_date: '2026-11-16',
    });
    const c = company((add) =>
      add(s, [monthly('i1', s, 'ion', '2026-10', 180_000), monthly('i2', s, 'ion', '2026-11', 180_000)]),
    );
    const at = mrrCalculator(c);
    expect(at('2026-10-31').total).toBe(180_000);
    expect(at('2026-11-16').total).toBe(180_000); // the day it ended still counts
    expect(at('2026-11-19').total).toBe(0);
  });

  it('shows a subscription that ended on the 31st as churn in the next month (Cobalt)', () => {
    const s = subscription('c', 'cobalt', '2026-02-16', { ended_date: '2026-03-31' });
    const c = company((add) =>
      add(s, [
        monthly('i1', s, 'cobalt', '2026-02', 180_000),
        monthly('i2', s, 'cobalt', '2026-03', 180_000),
      ]),
    );
    const at = mrrCalculator(c);
    const march = at('2026-03-31');
    const april = at('2026-04-30');
    expect(march.total).toBe(180_000);
    expect(april.total).toBe(0);
    expect(mrrMovement(march, april)).toMatchObject({
      churnedMrr: 180_000,
      customersLost: 1,
      mrrChurnRateBp: 10_000,
      customerChurnRateBp: 10_000,
    });
  });

  it('uses the latest invoice when two cover the same day (an upgrade)', () => {
    const s = subscription('a', 'atlas', '2026-01-16');
    const c = company((add) =>
      add(s, [
        monthly('i1', s, 'atlas', '2026-01', 180_000),
        monthly('i2', s, 'atlas', '2026-01', 240_000, {}),
      ]),
    );
    c.stripeInvoices[1]!.invoice_date = '2026-01-20';
    expect(mrrCalculator(c)('2026-01-31').total).toBe(240_000);
  });

  it('reports weekly prices as a coverage gap instead of approximating', () => {
    const s = subscription('w', 'weekly', '2026-01-16');
    const c = company((add) => add(s, [monthly('i1', s, 'weekly', '2026-01', 10_000, { interval: 'week' })]));
    const snap = mrrCalculator(c)('2026-01-20');
    expect(snap.total).toBe(0);
    expect(snap.coverageGaps[0]!.reason).toBe('unsupported_interval');
  });

  it('leaves non-USD lines out, and a live company ignores test-mode records', () => {
    const s = subscription('e', 'euro', '2026-01-16');
    const eur = company((add) => add(s, [monthly('i1', s, 'euro', '2026-01', 100_000, { currency: 'eur' })]));
    expect(mrrCalculator(eur)('2026-01-31').total).toBe(0);

    const t = subscription('t', 'test', '2026-01-16', { livemode: false });
    const row = monthly('i1', t, 'test', '2026-01', 90_000, { livemode: false });
    row.invoice.livemode = false;
    const live = company((add) => add(t, [row]));
    expect(mrrCalculator(live)('2026-01-31').total).toBe(0);
    expect(testModeIgnored(live)).toBe(3);
    const practice = company((add) => add(t, [row]), false);
    expect(mrrCalculator(practice)('2026-01-31').total).toBe(90_000);
    expect(testModeIgnored(practice)).toBe(0);
  });
});

describe('churn, expansion and concentration (S8.2.4)', () => {
  const snap = (values: Record<string, number>) => ({
    date: '2026-01-31',
    total: Object.values(values).reduce((a, b) => a + b, 0),
    arr: 0,
    sources: [],
    byCustomer: Object.entries(values).map(([id, value]) => ({ id, name: id, value, sources: [] })),
    byPlan: [],
    bySubscription: [],
    coverageGaps: [],
  });

  it('holds the bridge: previous + new + expansion − contraction − churned = current', () => {
    const before = snap({ atlas: 180_000, delta: 180_000, cobalt: 180_000, keystone: 90_000 });
    const after = snap({ atlas: 240_000, delta: 130_000, keystone: 90_000, beacon: 90_000 });
    const m = mrrMovement(before, after);
    expect(m).toMatchObject({
      previousMrr: 630_000,
      newMrr: 90_000,
      expansionMrr: 60_000,
      contractionMrr: 50_000,
      churnedMrr: 180_000,
    });
    expect(m.previousMrr + m.newMrr + m.expansionMrr - m.contractionMrr - m.churnedMrr).toBe(after.total);
    expect(m.mrrChurnRateBp).toBe(2857); // 180,000 ÷ 630,000
    expect(m.customerChurnRateBp).toBe(2500); // 1 of 4
    expect(m.churnedCustomerIds).toEqual(['cobalt']);
  });

  it('gives the top customer, top-three and top-five shares; with fewer, all are included', () => {
    const m = mrrMovement(null, snap({ a: 500, b: 300, c: 200 }));
    expect([m.topCustomerBp, m.topThreeBp, m.topFiveBp]).toEqual([5000, 10_000, 10_000]);
    const two = mrrMovement(null, snap({ a: 600, b: 400 }));
    expect(two.topThreeBp).toBe(10_000);
    // 400 + 200 + 100 = 700 of 1,000 → 7,000 bp; the five largest 900 of 1,000.
    const six = mrrMovement(null, snap({ a: 400, b: 200, c: 100, d: 100, e: 100, f: 100 }));
    expect([six.topCustomerBp, six.topThreeBp, six.topFiveBp]).toEqual([4000, 7000, 9000]);
    // Rounded half away from zero (rules.md 1.2): 2 + 2 + 2 = 6 of 9 → 6,666.67 bp → 6,667.
    const ninths = mrrMovement(null, snap({ a: 2, b: 2, c: 2, d: 1, e: 1, f: 1 }));
    expect(ninths.topThreeBp).toBe(6667);
  });

  it('never divides by zero: rates are unavailable with nothing before, concentration with no MRR', () => {
    const first = mrrMovement(null, snap({ a: 100 }));
    expect([first.mrrChurnRateBp, first.customerChurnRateBp]).toEqual([null, null]);
    const empty = mrrMovement(snap({}), snap({}));
    expect([empty.mrrChurnRateBp, empty.topCustomerBp, empty.topThreeBp, empty.topFiveBp]).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
