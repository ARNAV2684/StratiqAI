import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AS_OF, UNITS, findResult, keyedResults, mockRunReader, practiceRun, seriesOf } from './index';
import type { ActionFact } from './contract';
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
    // Since rules 2026.12.05-1 (ADR-0101) Base turns cash-flow positive in October 2027 and never runs out.
    expect(findResult(practiceRun, 'projected_runway_month', AS_OF, 'base')?.unit).toBe('unavailable');
    expect(findResult(practiceRun, 'projected_runway_status:cash_flow_positive', AS_OF, 'base')?.value).toBe(
      1,
    );
    expect(findResult(practiceRun, 'cash_flow_positive_month', AS_OF, 'base')?.value).toBe(202710);
    expect(findResult(practiceRun, 'projected_runway_month', AS_OF, 'worst')?.value).toBe(202705);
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
  });

  it('hold no track record of their own: the score is the run’s saved rows (S8.8.1)', () => {
    expect(practiceRun.facts).not.toHaveProperty('track_record');
    const hits = seriesOf(practiceRun, 'track_record_hit');
    expect(findResult(practiceRun, 'track_record_calls', AS_OF)?.value).toBe(hits.length);
    expect(findResult(practiceRun, 'track_record_hits', AS_OF)?.value).toBe(
      hits.filter((r) => r.value === 1).length,
    );
  });

  // 23 Dec 2026: the list kept saying "cash runs out in November 2027" after ADR-0101 changed the forecast.
  describe('the action items and the forecast', () => {
    const saved = (metric: string, scenario: 'base' | 'best' | 'worst') =>
      findResult(practiceRun, metric, AS_OF, scenario)?.value ?? null;
    /** 202705 as "May 2027". */
    const monthYear = (yyyymm: number) =>
      new Date(Date.UTC(Math.floor(yyyymm / 100), (yyyymm % 100) - 1)).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    const words = (a: ActionFact) => [a.title, a.why, a.next_step, a.question ?? ''].join(' ');

    it('an item about the money running out names only months the saved forecast has', () => {
      const months = (['base', 'best', 'worst'] as const)
        .flatMap((c) => [saved('projected_runway_month', c), saved('cash_flow_positive_month', c)])
        .filter((m) => m !== null)
        .map(monthYear);
      const about = practiceRun.facts.actions.filter((a) => /run(s|ning)? out/i.test(words(a)));
      expect(about.length).toBeGreaterThan(0);
      for (const a of about)
        for (const named of words(a).match(/\b[A-Z][a-z]+ 20\d{2}\b/g) ?? []) expect(months).toContain(named);
    });

    it('the runway item gives each case the end the run saved for it', () => {
      const item = practiceRun.facts.actions.find((a) => a.id === 'runway-worst')!;
      // Answer key: Base never runs out, cash-flow positive 202710; Worst runs out 202705, 7 months from now.
      expect(saved('projected_runway_status:cash_flow_positive', 'base')).toBe(1);
      expect(saved('projected_runway_status:runs_out', 'worst')).toBe(1);
      expect(item.title).toBe(
        `Your money never runs out on the base case, but on the worst case it runs out in ${monthYear(saved('projected_runway_month', 'worst')!)}`,
      );
      expect(item.why).toContain(
        `you turn cash-flow positive by ${monthYear(saved('cash_flow_positive_month', 'base')!)}`,
      );
      expect(saved('projected_runway_months_from_now', 'worst')).toBe(7);
      expect(item.why).toContain('cash runs out seven months from now');
    });
  });

  it('hire what-ifs never hold more cash than the base case, in any month', () => {
    // Base never runs out since ADR-0101, so the check is month by month, not on a run-out month.
    const base = seriesOf(practiceRun, 'forecast_ending_cash', 'base').map((r) => r.value!);
    expect(base).toHaveLength(24);
    for (const w of practiceRun.facts.what_ifs)
      w.ending_cash.forEach((cash, i) => expect(cash).toBeLessThanOrEqual(base[i]!));
  });
});
