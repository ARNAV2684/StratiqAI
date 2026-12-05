// S8.5.4 · Rule tests: rules that must hold for any company, tried on thousands of made-up ones.
// Arnav, 29 Nov 2026, "The core five":
//   1. a cost paid today never makes runway longer;
//   2. more cash never makes it shorter;
//   3. the 20%/10% caps always hold;
//   4. Best is never below Base, and Base never below Worst;
//   5. non-dollar rows never change a total.
// fast-check makes the companies (5,200 a run) and, when a rule breaks, shrinks the company to the smallest one that
// still breaks it.
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { computeCore, computeForecast, coreResultRows, type ForecastInput, type ForecastRun } from './index';
import { addMonths, lastDay } from './months';
import { inputs, invoiceWithLine, ledger, refund, subscription } from './test/builders';

const RUNS = { numRuns: 1000 };
// Each test tries up to 1,000 companies: about 0.5 s on Arnav's laptop, 7 s on CI's slower runner,
// over Vitest's 5-second default (lesson E39). The limit here leaves room.
vi.setConfig({ testTimeout: 60_000 });

/** A forecast's input: up to 30 finished months ending in L, and an as-of date at or after L's end. */
const forecastInput: fc.Arbitrary<ForecastInput> = fc
  .record({
    months: fc.integer({ min: 0, max: 30 }),
    lastMonth: fc.integer({ min: 0, max: 47 }).map((i) => addMonths('2023-01', i)),
    // 0: the as-of date is L's last day; 1–30: that day of the month after L (under way).
    asOfDay: fc.integer({ min: 0, max: 28 }),
    figures: fc.array(
      fc.record({
        income: fc.integer({ min: -2_000_000, max: 50_000_000 }),
        grossBurn: fc.integer({ min: -2_000_000, max: 50_000_000 }),
        cashRevenue: fc.integer({ min: 0, max: 50_000_000 }),
        operating: fc.integer({ min: 0, max: 50_000_000 }),
        financing: fc.integer({ min: 0, max: 5_000_000 }),
      }),
      { minLength: 30, maxLength: 30 },
    ),
    availableCash: fc.integer({ min: -100_000_000, max: 1_000_000_000 }),
    // Some companies have a stretch of months with no income or no spending (zero or below), which
    // leaves a growth window with no usable change (rules.md section 11).
    flat: fc.option(
      fc.record({
        from: fc.integer({ min: 0, max: 29 }),
        length: fc.integer({ min: 1, max: 12 }),
        which: fc.constantFrom('income', 'grossBurn', 'both'),
      }),
    ),
  })
  .map(({ months, lastMonth, asOfDay, figures, availableCash, flat }) => ({
    asOf:
      asOfDay === 0 ? lastDay(lastMonth) : `${addMonths(lastMonth, 1)}-${String(asOfDay).padStart(2, '0')}`,
    availableCash,
    history: figures.slice(0, months).map((f, i) => ({
      month: addMonths(lastMonth, i - months + 1),
      ...(() => {
        const inFlat = flat !== null && i >= flat.from && i < flat.from + flat.length;
        return {
          income: inFlat && flat.which !== 'grossBurn' ? -Math.abs(f.income) % 100 : f.income,
          grossBurn: inFlat && flat.which !== 'income' ? -Math.abs(f.grossBurn) % 100 : f.grossBurn,
        };
      })(),
      cashRevenue: f.cashRevenue,
      cashBurn: f.operating + f.financing,
      financingOutflows: f.financing,
    })),
  }));

const SCENARIOS = ['base', 'best', 'worst'] as const;

/** Current runway as a length: no figure while not burning cash is the longest. */
const currentLength = (f: ForecastRun) =>
  f.currentRunway.status === 'not_burning' ? Infinity : (f.currentRunway.monthsX100 ?? -Infinity);
/**
 * Projected runway as a length: out of cash now, then the month it runs out, then more than 24 months (cash-flow
 * positive is also never out of cash in the 24 months, ADR-0101).
 */
const projectedLength = (f: ForecastRun, s: (typeof SCENARIOS)[number]) => {
  const r = f.scenarios![s].projectedRunway;
  return r.status === 'out_of_cash_now' ? 0 : r.status === 'runs_out' ? r.monthsFromNow! : 25;
};

describe('rule 1: a cost paid today never makes runway longer', () => {
  it('in current runway and in every scenario, the month cash runs out and the lowest balance', () => {
    fc.assert(
      fc.property(forecastInput, fc.integer({ min: 1, max: 20_000_000 }), (input, cost) => {
        fc.pre(input.history.length > 0);
        const last = input.history.length - 1;
        const withCost: ForecastInput = {
          ...input,
          availableCash: input.availableCash - cost,
          history: input.history.map((m, i) =>
            i === last ? { ...m, grossBurn: m.grossBurn + cost, cashBurn: m.cashBurn + cost } : m,
          ),
        };
        const before = computeForecast(input);
        const after = computeForecast(withCost);
        expect(currentLength(after)).toBeLessThanOrEqual(currentLength(before));
        // Under 6 complete months neither has a forecast (ADR-0101); the cost changes no month count.
        expect(after.status).toBe(before.status);
        if (before.scenarios)
          for (const s of SCENARIOS) {
            expect(projectedLength(after, s)).toBeLessThanOrEqual(projectedLength(before, s));
            expect(after.scenarios![s].lowestBalance.cents).toBeLessThanOrEqual(
              before.scenarios![s].lowestBalance.cents,
            );
          }
      }),
      RUNS,
    );
  });

  it('also when it is paid after the last finished month, so only today’s cash shows it', () => {
    fc.assert(
      fc.property(forecastInput, fc.integer({ min: 1, max: 20_000_000 }), (input, cost) => {
        const before = computeForecast(input);
        const after = computeForecast({ ...input, availableCash: input.availableCash - cost });
        if (before.currentRunway.status !== 'unavailable')
          expect(currentLength(after)).toBeLessThanOrEqual(currentLength(before));
        if (before.scenarios)
          for (const s of SCENARIOS) {
            expect(projectedLength(after, s)).toBeLessThanOrEqual(projectedLength(before, s));
            expect(after.scenarios![s].lowestBalance.cents).toBe(
              before.scenarios![s].lowestBalance.cents - cost,
            );
          }
      }),
      RUNS,
    );
  });
});

describe('rule 2: more cash never makes runway shorter', () => {
  it('in current runway and in every scenario', () => {
    fc.assert(
      fc.property(forecastInput, fc.integer({ min: 1, max: 500_000_000 }), (input, extra) => {
        const before = computeForecast(input);
        const after = computeForecast({ ...input, availableCash: input.availableCash + extra });
        if (before.currentRunway.status !== 'unavailable')
          expect(currentLength(after)).toBeGreaterThanOrEqual(currentLength(before));
        if (before.scenarios)
          for (const s of SCENARIOS) {
            expect(projectedLength(after, s)).toBeGreaterThanOrEqual(projectedLength(before, s));
            after.scenarios![s].months.forEach((m, i) =>
              expect(m.endingCash).toBe(before.scenarios![s].months[i]!.endingCash + extra),
            );
          }
      }),
      RUNS,
    );
  });
});

describe('rule 3: the 20%/10% caps always hold', () => {
  it('every month of every scenario, for revenue and for cost', () => {
    fc.assert(
      fc.property(forecastInput, (input) => {
        const f = computeForecast(input);
        if (!f.scenarios) return;
        for (const s of SCENARIOS)
          for (const m of f.scenarios[s].months)
            for (const rate of [m.revenueRate, m.costRate]) {
              const cap = m.k <= 12 ? 200_000 : 100_000;
              expect(rate.cap).toBe(cap);
              expect(Math.abs(rate.used)).toBeLessThanOrEqual(cap);
              expect(rate.capped).toBe(Math.abs(rate.raw) > cap);
              expect(rate.used).toBe(rate.capped ? Math.sign(rate.raw) * cap : rate.raw);
            }
      }),
      RUNS,
    );
  });
});

describe('rule 4: Best is never below Base, and Base never below Worst', () => {
  it('at every month-end, and in the month cash runs out', () => {
    fc.assert(
      fc.property(forecastInput, (input) => {
        const f = computeForecast(input);
        if (!f.scenarios) return;
        const { base, best, worst } = f.scenarios;
        base.months.forEach((m, i) => {
          expect(best.months[i]!.endingCash).toBeGreaterThanOrEqual(m.endingCash);
          expect(m.endingCash).toBeGreaterThanOrEqual(worst.months[i]!.endingCash);
        });
        expect(projectedLength(f, 'best')).toBeGreaterThanOrEqual(projectedLength(f, 'base'));
        expect(projectedLength(f, 'base')).toBeGreaterThanOrEqual(projectedLength(f, 'worst'));
      }),
      RUNS,
    );
  });
});

describe('rule 5: non-dollar rows never change a total', () => {
  // A small company in dollars: a subscriber paying $400 a month, sales and rent through the bank, ads
  // on the card, and one Stripe refund that the March rent payment repeats (rules.md section 14).
  const sub = subscription('sub_usd', 'cus_usd', '2026-01-01');
  const MONTHS = ['01', '02', '03', '04', '05', '06'];
  const usdInvoices = MONTHS.map((m, i) =>
    invoiceWithLine(`in_usd_${m}`, sub, 'cus_usd', `2026-${m}-01`, {
      amount_net_cents: 40_000,
      period_start_date: `2026-${m}-01`,
      period_end_date: i < 5 ? `2026-${MONTHS[i + 1]}-01` : '2026-07-01',
    }),
  );
  function ledgerLines(extra: (l: ReturnType<typeof ledger>) => void = () => {}) {
    const l = ledger();
    l.post('2026-01-02', { checking: 50_000, equity: 50_000 });
    for (const m of ['01', '02', '03', '04', '05']) {
      l.post(`2026-${m}-10`, { checking: 4000, sales: 4000 }, 'customer-a');
      l.post(`2026-${m}-20`, { checking: -2500, rent: 2500 }, 'landlord');
      l.post(`2026-${m}-25`, { card: 300, ads: 300 }, 'ads-co');
    }
    extra(l);
    return l.lines;
  }
  const notices = new Set(['non_usd_ledger_lines', 'non_usd_stripe_invoices']);
  const run = (parts: Parameters<typeof inputs>[0]) =>
    computeCore(inputs({ stripeSubscriptions: [sub], ...parts }), { asOf: '2026-06-15' });
  const everyTotal = (core: ReturnType<typeof computeCore>) =>
    coreResultRows(core).filter((r) => !notices.has(r.metric));
  const usdRefund = refund('re_usd', '2026-03-18', 2500);
  const plainCore = run({
    ledgerLines: ledgerLines(),
    stripeInvoices: usdInvoices.map((x) => x.invoice),
    stripeInvoiceLines: usdInvoices.map((x) => x.line),
    stripeRefunds: [usdRefund],
  });

  it('starts from a company where MRR and the refund check have something to count', () => {
    expect(plainCore.mrr['2026-05']!.total).toBe(40_000);
    expect(plainCore.doubleRefunds).toHaveLength(1);
  });

  it('adds ledger lines, Stripe invoices, subscriptions and refunds in other currencies: every other row stays the same', () => {
    const plain = everyTotal(plainCore);
    const currency = fc.constantFrom('eur', 'gbp', 'cad', 'inr');
    const day = fc.integer({ min: 1, max: 165 });
    const date = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10);
    const account = fc.constantFrom('checking', 'savings', 'card', 'sales', 'rent', 'ads', 'loan', 'equity');
    const foreignLine = fc.record({
      day,
      a: account,
      b: account,
      dollars: fc.integer({ min: -100_000, max: 100_000 }),
      currency,
    });
    // A foreign invoice on the dollar subscription or on a foreign one, covering one month.
    const foreignInvoice = fc.record({
      month: fc.constantFrom(...MONTHS),
      onUsdSub: fc.boolean(),
      cents: fc.integer({ min: 1, max: 5_000_000 }),
      currency,
    });
    // A foreign refund near a rent payment, often of exactly the rent: only its currency keeps it out.
    const foreignRefund = fc.record({
      day: fc.integer({ min: 40, max: 150 }),
      dollars: fc.oneof(fc.constant(2500), fc.integer({ min: 1, max: 9000 })),
      currency,
    });
    fc.assert(
      fc.property(
        fc.array(foreignLine, { maxLength: 12 }),
        fc.array(foreignInvoice, { maxLength: 6 }),
        fc.array(foreignRefund, { maxLength: 4 }),
        (lines, invoices, refunds) => {
          const foreignSub = subscription('sub_eur', 'cus_eur', '2026-01-01', { currency: 'eur' });
          const extra = invoices.map((x, i) =>
            invoiceWithLine(
              `in_fx_${i}`,
              x.onUsdSub ? sub : foreignSub,
              x.onUsdSub ? 'cus_usd' : 'cus_eur',
              `2026-${x.month}-02`,
              {
                amount_net_cents: x.cents,
                period_start_date: `2026-${x.month}-02`,
                period_end_date:
                  x.month === '06' ? '2026-07-02' : `2026-${MONTHS[MONTHS.indexOf(x.month) + 1]}-02`,
                currency: x.currency,
              },
              { currency: x.currency },
            ),
          );
          const all = [...usdInvoices, ...extra];
          const core = run({
            stripeSubscriptions: [sub, foreignSub],
            ledgerLines: ledgerLines((l) => {
              for (const x of lines)
                l.post(
                  date(x.day),
                  x.a === x.b ? { [x.a]: x.dollars } : { [x.a]: x.dollars, [x.b]: -x.dollars },
                  'customer-a',
                  {
                    currency: x.currency,
                  },
                );
            }),
            stripeInvoices: all.map((x) => x.invoice),
            stripeInvoiceLines: all.map((x) => x.line),
            stripeRefunds: [
              usdRefund,
              ...refunds.map((x, i) =>
                refund(`re_fx_${i}`, date(x.day), x.dollars, { currency: x.currency }),
              ),
            ],
          });
          expect(everyTotal(core)).toEqual(plain);
        },
      ),
      { numRuns: 200 },
    );
  });
});
