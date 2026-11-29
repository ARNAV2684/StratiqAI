import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AS_OF, UNITS, findResult, keyedResults, mockRunReader, practiceRun, seriesOf } from './index';
import { PRACTICE_ROWS } from './practice-run.generated';

const repo = join(__dirname, '..', '..', '..');
const csv = readFileSync(join(repo, 'docs', 'data', 'answer-key.csv'), 'utf8').replace(/\r\n/g, '\n');
const csvRows = csv.trimEnd().split('\n').slice(1);

describe('the practice mock run', () => {
  it('is the answer key, row for row (re-run `pnpm mock-run:build` if this fails)', () => {
    expect(PRACTICE_ROWS.length).toBe(csvRows.length);
    PRACTICE_ROWS.forEach(([metric, period, scenario, value, unit, label], i) => {
      expect([metric, period, scenario, value === null ? '' : String(value), unit, label].join(',')).toBe(
        csvRows[i],
      );
    });
  });

  it('says it is a mock, for the practice company, as of 19 Nov 2026', async () => {
    const run = await mockRunReader.latest('any-company');
    expect(run).toBe(practiceRun);
    expect(run.meta.is_mock).toBe(true);
    expect(run.meta.trigger).toBe('mock');
    expect(run.company.data_as_of).toBe('2026-11-19');
    expect(run.company.name).toBe('Fernhollow Software, Inc.');
  });

  it('keeps the contract: known units, integer values, null only when unavailable, known periods', () => {
    for (const r of practiceRun.results) {
      expect(UNITS).toContain(r.unit);
      expect(['', 'base', 'best', 'worst']).toContain(r.scenario);
      expect(r.period === AS_OF || /^\d{4}-\d{2}$/.test(r.period)).toBe(true);
      if (r.value === null) expect(r.unit).toBe('unavailable');
      else expect(Number.isInteger(r.value)).toBe(true);
    }
  });

  it('answers lookups without calculating', () => {
    expect(findResult(practiceRun, 'mrr', '2026-10')?.value).toBe(2080000);
    expect(findResult(practiceRun, 'projected_runway_month', AS_OF, 'base')?.value).toBe(202711);
    expect(findResult(practiceRun, 'projected_runway_month', AS_OF, 'best')?.unit).toBe('unavailable');
    expect(findResult(practiceRun, 'no_such_metric', '2026-10')).toBeUndefined();
    const cash = seriesOf(practiceRun, 'cash_month_end');
    expect(cash).toHaveLength(24);
    expect(cash[0]!.period).toBe('2024-11');
    expect(cash.at(-1)!.period).toBe('2026-10');
    const customers = keyedResults(practiceRun, 'mrr_by_customer', '2026-10');
    expect(customers.length).toBeGreaterThan(0);
    // Filed by ID, shown by name (Arnav, 29 Nov 2026: "By ID, name shown").
    expect(customers.every((c) => c.key.startsWith('stripe:customer:') && c.label !== '')).toBe(true);
  });
});

describe('the practice run facts (stand-ins for S8.8)', () => {
  it('are marked mock and agree with the run rows they come from', () => {
    const f = practiceRun.facts;
    expect(f.is_mock).toBe(true);
    const cash = f.tiles.cash!;
    expect(cash.value).toBe(findResult(practiceRun, 'cash_month_end', '2026-10')?.value);
    expect(cash.previous_value).toBe(findResult(practiceRun, 'cash_month_end', '2026-09')?.value);
    expect(f.tiles.mrr!.state).toBe('open_month');
    expect(f.insights.find((i) => i.area === 'revenue')!.movers.map((m) => m.name)).toEqual([
      'Cobalt Security',
      'Ion Analytics',
    ]);
    expect(f.track_record.hits).toBeLessThanOrEqual(f.track_record.calls);
  });

  it('hire what-ifs never last longer than the base case', () => {
    const base = findResult(practiceRun, 'projected_runway_month', AS_OF, 'base')!.value!;
    for (const w of practiceRun.facts.what_ifs) {
      expect(w.runway_month).not.toBeNull();
      expect(Number(w.runway_month!.replace('-', ''))).toBeLessThanOrEqual(base);
    }
  });
});
