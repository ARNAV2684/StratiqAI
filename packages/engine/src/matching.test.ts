// S8.6 · Our numbers against Stripe's and QuickBooks' (rules.md section 12), on tiny made-up companies for
// the cases the practice company and Northstar don't have. Tested through the engine's front door.
import { describe, expect, it } from 'vitest';
import { computeCore } from './index';
import { inputs, invoiceWithLine, ledger, subscription } from './test/builders';
import type { StripePrice, StripeSubscription } from './types';

const AS_OF = '2026-06-15';

function price(id: string, dollars: number, interval: 'month' | 'year' | 'week' = 'month'): StripePrice {
  return {
    id: `stripe:price:${id}`,
    company_id: 'test-co',
    source: 'stripe',
    source_id: id,
    currency: 'usd',
    raw_ref: `test#${id}`,
    version: 1,
    deleted_at: null,
    livemode: true,
    product_id: 'stripe:product:plan',
    unit_amount_cents: Math.round(dollars * 100),
    price_type: 'recurring',
    interval,
    interval_count: 1,
  };
}

/** A subscription on `monthly` ($100 a month) invoiced for June with `net` after a discount of `discount`. */
function billed(id: string, sub: Partial<StripeSubscription>, gross: number, net = gross) {
  const s = subscription(id, `cus_${id}`, '2026-01-01', sub);
  const { invoice, line } = invoiceWithLine(`in_${id}`, s, `cus_${id}`, '2026-06-01', {
    amount_cents: gross * 100,
    amount_net_cents: net * 100,
    discount_cents: (gross - net) * 100,
    period_start_date: '2026-06-01',
    period_end_date: '2026-07-01',
  });
  return { s, invoice, line };
}

function compare(parts: ReturnType<typeof billed>[], subsOnly: StripeSubscription[] = []) {
  const core = computeCore(
    inputs({
      company: { ...inputs().company, data_as_of: AS_OF },
      stripePrices: [price('monthly', 100), price('weekly', 10, 'week')],
      stripeSubscriptions: [...parts.map((p) => p.s), ...subsOnly],
      stripeInvoices: parts.map((p) => p.invoice),
      stripeInvoiceLines: parts.map((p) => p.line),
    }),
    { asOf: AS_OF },
  );
  return {
    ...core.stripeMrr,
    reasons: core.stripeMrr.parts.map((p) => [
      p.subscriptionId.replace('stripe:subscription:', ''),
      p.reason,
      p.cents,
    ]),
  };
}

describe("our MRR against Stripe's own figure (S8.6.1)", () => {
  it('matches when the invoice is the plan price', () => {
    expect(compare([billed('a', {}, 100)])).toMatchObject({
      stripeStyleMrr: 10_000,
      ourMrr: 10_000,
      gapCents: 0,
      parts: [],
    });
  });

  it("names a discount: Stripe's figure ignores it, ours is after it", () => {
    expect(compare([billed('a', {}, 100, 80)]).reasons).toEqual([['a', 'discount', 2_000]]);
  });

  it('names a price that differs from the last invoice, in either direction', () => {
    expect(compare([billed('up', {}, 120), billed('down', {}, 70)]).reasons).toEqual([
      ['up', 'price', -2_000],
      ['down', 'price', 3_000],
    ]);
  });

  it('splits one subscription with both: a discount and a price change', () => {
    expect(compare([billed('a', { quantity: 2 }, 100, 90)]).reasons).toEqual([
      ['a', 'discount', 1_000],
      ['a', 'price', 10_000],
    ]);
  });

  it('names no invoice yet: Stripe counts a subscription no invoice covers today', () => {
    expect(compare([], [subscription('new', 'cus_new', '2026-06-10')]).reasons).toEqual([
      ['new', 'no_invoice', 10_000],
    ]);
  });

  it('names a subscription Stripe no longer counts while its last invoice still covers today', () => {
    expect(compare([billed('gone', { status: 'canceled', ended_date: AS_OF }, 100)]).reasons).toEqual([
      ['gone', 'ended', -10_000],
    ]);
  });

  it("uses the plan's price even when its price record is marked deleted (Stripe still bills it)", () => {
    const c = computeCore(
      inputs({
        company: { ...inputs().company, data_as_of: AS_OF },
        stripePrices: [{ ...price('monthly', 100), deleted_at: '2026-05-01T00:00:00Z' }],
        stripeSubscriptions: [billed('a', {}, 100).s],
        stripeInvoices: [billed('a', {}, 100).invoice],
        stripeInvoiceLines: [billed('a', {}, 100).line],
      }),
      { asOf: AS_OF },
    ).stripeMrr;
    expect(c).toMatchObject({ stripeStyleMrr: 10_000, gapCents: 0, parts: [] });
  });

  it('leaves out a weekly plan on both sides (V1 does not normalise it)', () => {
    expect(
      compare([], [subscription('w', 'cus_w', '2026-06-10', { price_id: 'stripe:price:weekly' })]),
    ).toMatchObject({
      stripeStyleMrr: 0,
      gapCents: 0,
      parts: [],
    });
  });

  it('always adds the reasons up to the whole gap', () => {
    const c = compare(
      [billed('a', {}, 100, 80), billed('b', { quantity: 3 }, 150), billed('c', { status: 'unpaid' }, 100)],
      [subscription('d', 'cus_d', '2026-06-10')],
    );
    expect(c.parts.reduce((t, p) => t + p.cents, 0)).toBe(c.gapCents);
    expect(c.gapCents).toBe(c.stripeStyleMrr - c.ourMrr);
  });
});

describe('Stripe revenue against QuickBooks revenue (S8.6.2)', () => {
  /** A June with `mrr` of subscription revenue in Stripe and `income` booked in QuickBooks. */
  function june(income: number, mrr: number, extra: 'yearly' | 'one-off' | null = null) {
    const l = ledger();
    l.post('2026-06-10', { checking: income, sales: income });
    const s = subscription('a', 'cus_a', '2026-01-01');
    const { invoice, line } = invoiceWithLine('in_a', s, 'cus_a', '2026-06-01', {
      amount_net_cents: mrr * 100,
      period_start_date: '2026-06-01',
      period_end_date: '2026-07-01',
    });
    const lines = [line];
    if (extra === 'yearly')
      lines.push({
        ...line,
        id: 'stripe:il:yearly',
        amount_net_cents: 0,
        interval: 'year',
        subscription_id: null,
      });
    if (extra === 'one-off')
      lines.push({
        ...line,
        id: 'stripe:il:setup',
        is_recurring: false,
        line_type: 'invoiceitem',
        subscription_id: null,
      });
    const core = computeCore(
      inputs({
        ledgerLines: l.lines,
        stripeSubscriptions: [s],
        stripeInvoices: [invoice],
        stripeInvoiceLines: lines,
      }),
      { asOf: '2026-06-30' },
    );
    return core.revenueCheck['2026-06']!;
  }

  it('does not warn at exactly 10% apart, and warns just above it', () => {
    expect(june(1_100, 1_000)).toMatchObject({ gapCents: 10_000, warn: false, reason: null });
    expect(june(1_100.01, 1_000)).toMatchObject({ gapCents: 10_001, warn: true });
  });

  it('names an annual plan first, then one-off charges, else timing', () => {
    expect(june(2_000, 1_000, 'yearly')).toMatchObject({
      reason: 'annual plan',
      reasonSources: ['stripe:il:yearly'],
    });
    expect(june(2_000, 1_000, 'one-off')).toMatchObject({
      reason: 'one-off charges',
      reasonSources: ['stripe:il:setup'],
    });
    expect(june(2_000, 1_000)).toMatchObject({ reason: 'timing', reasonSources: [] });
  });

  it('is unavailable with no MRR', () => {
    expect(june(1_000, 0)).toMatchObject({ gapCents: null, warn: false, reason: null });
  });
});
