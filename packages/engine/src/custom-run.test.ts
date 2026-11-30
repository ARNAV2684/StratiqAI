// S10.2.1, S10.5.1, S10.6.6 (backend half) · Custom inside a full run (S10 chunk C). A saved what-if is
// redrawn on every run (Arnav, 30 Nov 2026: "Redraw on new numbers"), and it must never move a real
// number: Base, Best, Worst, every card and every other row stay exactly as with no what-if, with and
// without hires (Arnav, 30 Nov 2026: "All four below").
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { computeCore, coreResultRows, type CustomInputs, type ResultRow } from './index';
import { inputs, ledger } from './test/builders';
import { loadFixtures } from './test/load-fixtures';

// Many whole runs: about 2.5 s and 6 s locally for the two property tests. CI's runner was about 12 times
// slower on 30 Nov (a 0.75 s test took 8.9 s there), so the limit leaves room for ~72 s and more (E39).
vi.setConfig({ testTimeout: 300_000 });

const practice = loadFixtures('practice-company');
const asOf = practice.company.data_as_of;
const plainRows = coreResultRows(computeCore(practice, { asOf }));

const notCustom = (rows: ResultRow[]) => rows.filter((r) => r.scenario !== 'custom');
const customOnly = (rows: ResultRow[]) => rows.filter((r) => r.scenario === 'custom');

/** A founder's what-if: any rates, caps and up to five hire lines (wider than the server allows). */
const whatIf: fc.Arbitrary<CustomInputs> = fc.record(
  {
    revenueRatePpm: fc.integer({ min: -900_000, max: 900_000 }),
    costRatePpm: fc.integer({ min: -900_000, max: 900_000 }),
    capFirstYearPpm: fc.integer({ min: 0, max: 900_000 }),
    capSecondYearPpm: fc.integer({ min: 0, max: 900_000 }),
    hires: fc.array(
      fc.record({
        people: fc.integer({ min: 1, max: 50 }),
        monthlyCostCents: fc.integer({ min: 0, max: 10_000_000 }),
        startMonth: fc
          .integer({ min: 0, max: 47 })
          .map((i) => `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`),
      }),
      { maxLength: 5 },
    ),
  },
  { requiredKeys: ['hires'] },
);

describe('a what-if inside a full run', () => {
  it('adds its own line, under the scenario custom, and nothing else', () => {
    const rows = coreResultRows(
      computeCore(practice, {
        asOf,
        custom: {
          revenueRatePpm: 50_000,
          hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
        },
      }),
    );
    expect(notCustom(rows)).toEqual(plainRows);
    const custom = customOnly(rows);
    // 24 months × 9 monthly figures, plus the rates, the runway and the lowest balance.
    expect(custom.filter((r) => r.metric === 'forecast_ending_cash')).toHaveLength(24);
    expect(custom.filter((r) => r.metric === 'forecast_hire_cost')).toHaveLength(24);
    expect(custom.find((r) => r.metric === 'growth_revenue_raw')!.value).toBe(50_000);
    // Two engineers at $12,000 a month each from March 2027: $24,000 a month from then on.
    const hireCost = custom.filter((r) => r.metric === 'forecast_hire_cost');
    expect(hireCost.find((r) => r.period === '2027-02')!.value).toBe(0);
    expect(hireCost.find((r) => r.period === '2027-03')!.value).toBe(2_400_000);
  });

  it('with nothing changed, draws exactly Base: same months, same runway, no hire cost', () => {
    const rows = coreResultRows(computeCore(practice, { asOf, custom: { hires: [] } }));
    const base = rows.filter((r) => r.scenario === 'base');
    const custom = customOnly(rows).filter((r) => r.metric !== 'forecast_hire_cost');
    expect(custom.map((r) => ({ ...r, scenario: 'base' }))).toEqual(base);
    expect(
      customOnly(rows)
        .filter((r) => r.metric === 'forecast_hire_cost')
        .every((r) => r.value === 0),
    ).toBe(true);
  });

  it('with no what-if saved, a run has no custom rows at all', () => {
    expect(customOnly(plainRows)).toEqual([]);
  });

  it('never moves a real number on the practice company, whatever the what-if (200 what-ifs)', () => {
    fc.assert(
      fc.property(whatIf, (custom) => {
        expect(notCustom(coreResultRows(computeCore(practice, { asOf, custom })))).toEqual(plainRows);
      }),
      { numRuns: 200 },
    );
  });

  it('never moves a real number on made-up companies, with and without hires (2,000 companies)', () => {
    // A small company (the builders' books start on 1 Jan 2026): an opening balance, then each month its sales, rent and ads, all made up.
    const company = fc.record({
      opening: fc.integer({ min: 0, max: 500_000 }),
      months: fc.array(
        fc.record({
          sales: fc.integer({ min: 0, max: 40_000 }),
          rent: fc.integer({ min: 0, max: 30_000 }),
          ads: fc.integer({ min: 0, max: 10_000 }),
        }),
        { minLength: 1, maxLength: 14 },
      ),
      asOfDay: fc.integer({ min: 1, max: 28 }),
    });
    fc.assert(
      fc.property(company, whatIf, ({ opening, months, asOfDay }, custom) => {
        const l = ledger();
        l.post('2026-01-02', { checking: opening, equity: opening });
        months.forEach((m, i) => {
          const month = `${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
          if (m.sales) l.post(`${month}-10`, { checking: m.sales, sales: m.sales }, 'customer-a');
          if (m.rent) l.post(`${month}-20`, { checking: -m.rent, rent: m.rent }, 'landlord');
          if (m.ads) l.post(`${month}-25`, { card: m.ads, ads: m.ads }, 'ads-co');
        });
        const n = months.length;
        const asOfDate = `${2026 + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}-${String(asOfDay).padStart(2, '0')}`;
        const books = inputs({ ledgerLines: l.lines });
        const plain = coreResultRows(computeCore(books, { asOf: asOfDate }));
        const withWhatIf = coreResultRows(computeCore(books, { asOf: asOfDate, custom }));
        expect(notCustom(withWhatIf)).toEqual(plain);
      }),
      { numRuns: 2000 },
    );
  });
});
