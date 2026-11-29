// S8.1.1, S8.2.6 · One pass over the practice company: structure, drivers, tracing and determinism.
import { describe, expect, it } from 'vitest';
import { computeCore, RULES_VERSION } from './core';
import { UnlistedInputError } from './guard';
import { METRIC_MAP, METRIC_MAP_RULES_VERSION } from './metric-map.generated';
import { coreResultRows } from './result-rows';
import { loadFixtures } from './test/load-fixtures';

const inputs = loadFixtures('practice-company');
const core = computeCore(inputs, { asOf: inputs.company.data_as_of });

describe('the engine on the practice company', () => {
  it('carries the rules version the metric map was written for', () => {
    expect(core.rulesVersion).toBe(RULES_VERSION);
    expect(RULES_VERSION).toBe(METRIC_MAP_RULES_VERSION);
  });

  it("gives today's numbers", () => {
    expect(core.cash.available.value).toBe(73_646_149);
    expect(core.cash.asOf).toBe('2026-11-19');
    const october = core.burns['2026-10']!;
    expect(core.pnl['2026-10']!.grossBurn.value).toBe(9_147_209);
    expect(october.cashBurn.value).toBe(9_395_439);
    expect(october.operatingNetBurn.value).toBe(6_910_074);
    expect(october.netCashBurn.value).toBe(7_277_574);
    expect(core.mrr['2026-10']!.total).toBe(2_080_000);
    expect(core.mrr['2026-11']!.total).toBe(1_720_000);
    expect(core.mrr['2026-11']!.arr).toBe(20_640_000);
    expect(core.mrrMovements['2026-11']!).toMatchObject({
      churnedMrr: 360_000,
      customersLost: 2,
      activeCustomers: 10,
    });
  });

  it('holds the cash bridge in every complete month', () => {
    let previous = 0;
    for (const month of core.months.complete) {
      const b = core.burns[month]!;
      const setup = month === '2024-11' ? 15_000_000 : 0; // the opening-balance entry is cash and nothing else
      const expected =
        previous -
        b.netCashBurn.value +
        b.financingInflows.value +
        b.cardPurchases -
        b.cardPayments.value +
        setup;
      expect(core.cash.monthEnd[month]!.value, month).toBe(expected);
      previous = expected;
    }
  });

  it('holds the MRR bridge in every month', () => {
    for (const [period, m] of Object.entries(core.mrrMovements))
      expect(m.previousMrr + m.newMrr + m.expansionMrr - m.contractionMrr - m.churnedMrr, period).toBe(
        core.mrr[period]!.total,
      );
  });

  it('finds the drivers: the biggest movers month over month (S8.2.6)', () => {
    // October 2025: the $10,000 launch-event sponsorship drives marketing spend.
    const october = core.drivers['2025-10']!;
    expect(october.costByVendor[0]).toMatchObject({ name: 'Brightline Media', change: 1_000_000 });
    expect(october.costByCategory[0]!.name).toBe('Advertising & Marketing');
    expect(october.costByCategory[0]!.change).toBeGreaterThanOrEqual(1_000_000 - 200_000);
    expect(october.revenueByCustomer[0]).toMatchObject({
      name: 'Ion Analytics',
      previous: 0,
      current: 180_000,
      change: 180_000,
    });
    // November 2025: Lumen moves to the annual plan, a $600 step down, shown by customer and by plan.
    const november = core.drivers['2025-11']!;
    expect(november.revenueByCustomer[0]).toMatchObject({ name: 'Lumen Education', change: -60_000 });
    expect(november.revenueByPlan.map((p) => [p.name, p.change])).toEqual([
      ['Growth', -180_000],
      ['Annual Growth', 120_000],
    ]);
    // April 2026: Forge upgrades from Growth to Scale.
    expect(core.drivers['2026-04']!.revenueByCustomer[0]).toMatchObject({
      name: 'Forge Mobility',
      change: 170_000,
    });
    // Every driver list is ranked by the size of the change.
    for (const d of Object.values(core.drivers))
      for (const list of [d.revenueByCustomer, d.revenueByPlan, d.costByCategory, d.costByVendor])
        for (let i = 1; i < list.length; i += 1)
          expect(Math.abs(list[i - 1]!.change)).toBeGreaterThanOrEqual(Math.abs(list[i]!.change));
  });

  it('traces every number to its rows: a total is the sum of its sources', () => {
    const amount = new Map(inputs.ledgerLines.map((l) => [l.id, l.amount_cents]));
    const balance = new Map(inputs.ledgerLines.map((l) => [l.id, l.balance_cents]));
    const sumOf = (ids: string[], by: Map<string, number>) => ids.reduce((a, id) => a + by.get(id)!, 0);
    expect(sumOf(core.cash.available.sources, balance)).toBe(core.cash.available.value);
    for (const month of core.months.complete) {
      const p = core.pnl[month]!;
      expect(sumOf(p.income.sources, amount), month).toBe(p.income.value);
      expect(sumOf(p.grossBurn.sources, amount), month).toBe(p.grossBurn.value);
      expect(sumOf(core.cash.monthEnd[month]!.sources, balance), month).toBe(
        core.cash.monthEnd[month]!.value,
      );
      const snapshot = core.mrr[month]!;
      const lines = new Map(inputs.stripeInvoiceLines.map((l) => [l.id, l]));
      expect(
        snapshot.sources.reduce(
          (a, id) =>
            a + Math.round(lines.get(id)!.amount_net_cents / (lines.get(id)!.interval === 'year' ? 12 : 1)),
          0,
        ),
        month,
      ).toBe(snapshot.total);
    }
    // Every row that carries sources names rows that exist.
    const known = new Set([
      ...inputs.ledgerLines.map((l) => l.id),
      ...inputs.stripeInvoiceLines.map((l) => l.id),
      ...inputs.stripeInvoices.map((i) => i.id),
      ...inputs.reportTotals.map((t) => t.id),
      // Stripe's own MRR figure is made from subscriptions (S8.6.1).
      ...inputs.stripeSubscriptions.map((s) => s.id),
    ]);
    const txns = new Set(inputs.ledgerLines.map((l) => l.txn_id));
    for (const r of coreResultRows(core))
      for (const id of r.sources) expect(known.has(id) || txns.has(id), `${r.metric}: ${id}`).toBe(true);
  });

  it('is deterministic and does not depend on row order', () => {
    const shuffled = {
      ...inputs,
      ledgerLines: [...inputs.ledgerLines].reverse(),
      stripeInvoiceLines: [...inputs.stripeInvoiceLines].reverse(),
      stripeInvoices: [...inputs.stripeInvoices].reverse(),
      stripeSubscriptions: [...inputs.stripeSubscriptions].reverse(),
      accounts: [...inputs.accounts].reverse(),
    };
    const strip = (rows: ReturnType<typeof coreResultRows>) =>
      rows.map((r) => `${r.metric}|${r.period}|${r.value}|${r.unit}`).sort();
    expect(strip(coreResultRows(computeCore(shuffled, { asOf: '2026-11-19' })))).toEqual(
      strip(coreResultRows(core)),
    );
    expect(strip(coreResultRows(computeCore(inputs, { asOf: '2026-11-19' })))).toEqual(
      strip(coreResultRows(core)),
    );
  });

  it('never changes its inputs', () => {
    const before = JSON.stringify(inputs);
    computeCore(inputs, { asOf: '2026-11-19' });
    expect(JSON.stringify(inputs)).toBe(before);
  });

  it('can run "as of" an earlier day: later rows do not exist yet', () => {
    const april = computeCore(inputs, { asOf: '2026-04-30' });
    expect(april.months.last).toBe('2026-04');
    expect(april.months.current).toBeNull();
    expect(april.months.complete).toHaveLength(18);
    expect(april.cash.available.value).toBe(core.cash.monthEnd['2026-04']!.value);
    expect(april.mrr['2026-04']!.total).toBe(2_080_000);
    expect(april.burns['2026-04']!.netCashBurn.value).toBe(core.burns['2026-04']!.netCashBurn.value);
    expect(april.lookAlikes).toHaveLength(0); // the May 2026 look-alikes have not happened yet
  });

  it('ignores test-mode Stripe records when the company is live', () => {
    const live = computeCore(
      { ...inputs, company: { ...inputs.company, is_test_company: false } },
      { asOf: '2026-11-19' },
    );
    expect(live.mrr['2026-10']!.total).toBe(0);
    expect(live.notices.testModeRowsIgnored).toBeGreaterThan(0);
    expect(core.notices.testModeRowsIgnored).toBe(0);
    // The books are not Stripe: cash and burn are unchanged.
    expect(live.cash.available.value).toBe(core.cash.available.value);
  });

  it('reads only the fields the metric map lists (the guard is live)', () => {
    // The whole run above went through the guard without tripping it. Now take one field MRR needs
    // off the map for a moment: the same run must fail with UnlistedInputError, which proves the
    // engine really reads through the map and not around it.
    const entry = METRIC_MAP.mrr as { inputs: Record<string, readonly string[]> };
    const listed = entry.inputs.stripe_invoice_lines!;
    entry.inputs.stripe_invoice_lines = listed.filter((f) => f !== 'amount_net_cents');
    try {
      expect(() => computeCore(inputs, { asOf: inputs.company.data_as_of })).toThrow(UnlistedInputError);
    } finally {
      entry.inputs.stripe_invoice_lines = listed;
    }
    expect(() => computeCore(inputs, { asOf: inputs.company.data_as_of })).not.toThrow();
  });

  it('finds the planted notices', () => {
    expect(core.lookAlikes).toHaveLength(1);
    expect(core.lookAlikes[0]).toMatchObject({
      amount_cents: 600_000,
      days_apart: 9,
      date: '2026-05-16',
      earlier_date: '2026-05-07',
    });
    expect(core.months.complete.filter((m) => core.uncategorised[m]!.flagged)).toEqual(['2026-01']);
    expect(core.notices.openingBalanceTxnIds).toHaveLength(1);
    expect(core.notices.nonUsdLineIds).toHaveLength(2);
    expect(core.notices.nonUsdStripeInvoiceIds).toHaveLength(1);
    expect(core.dataChecks).toEqual({ rollForwardBreaks: [], pnlMismatches: [], cashMismatches: [] });
  });
});
