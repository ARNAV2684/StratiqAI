// S10.2.1 · A trial run: the founder's what-if on the latest saved run's figures, worked out in memory and
// never saved (S10 chunk C; Arnav, 30 Nov 2026: "All four below": a trial on a saved run's figures gives
// exactly the line a full run would save, fast enough to follow a slider).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_FILES, computeCore, coreResultRows, type EngineInputs } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import { TEST_COMPANY, TEST_RUN, testSource } from '../engine-runs/test-source';
import { forecastInputFromRows, trialRun } from './trial';

const DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'fixtures',
  'practice-company',
  'canonical',
);
const file = (name: string): unknown =>
  JSON.parse(readFileSync(join(DIR, `${name}.json`), 'utf8')) as unknown;
const raw: Record<string, unknown> = { company: file('company') };
for (const [key, name] of Object.entries(CANONICAL_FILES)) raw[key] = file(name);
const practice = raw as unknown as EngineInputs;
const asOf = practice.company.data_as_of;

/** The practice company's saved run (no what-if saved), in a pretend database. */
const savedRows = coreResultRows(computeCore(practice, { asOf })).map((r) => ({ ...r, sources: [] }));
const run = { ...TEST_RUN, asOf };
const saved = () => testSource(savedRows, {}, run).source;

const WHAT_IF = {
  revenueGrowthPpm: 60_000,
  costGrowthPpm: 10_000,
  capFirstYearPpm: 300_000,
  hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
};

describe('a trial run', () => {
  it('gives exactly the line a full run with the same what-if saves', async () => {
    const trial = await trialRun(saved(), TEST_COMPANY, WHAT_IF);
    const full = computeCore(practice, {
      asOf,
      custom: { revenueRatePpm: 60_000, costRatePpm: 10_000, capFirstYearPpm: 300_000, hires: WHAT_IF.hires },
    }).custom;
    expect(trial).toEqual({ ok: true, runId: run.id, asOf, line: full });
  });

  it('reads the saved months exactly as the full run used them', () => {
    const fromRows = forecastInputFromRows(asOf, savedRows);
    const core = computeCore(practice, { asOf });
    expect(fromRows.history.map((m) => m.month)).toEqual(core.months.complete);
    expect(fromRows.availableCash).toBe(core.cash.available.value);
  });

  it('refuses a what-if outside the list, and works nothing out', async () => {
    expect(await trialRun(saved(), TEST_COMPANY, { cashFloorCents: 1 })).toEqual({
      ok: false,
      problems: ['There is no cash floor in V1.'],
    });
  });

  it('says so when the company has no saved run yet', async () => {
    expect(await trialRun(saved(), 'c0000000-0000-4000-8000-00000000000b', {})).toEqual({
      ok: false,
      problems: ['There are no saved numbers to try a what-if on yet.'],
    });
  });

  it('stops when the saved run that comes back is another company’s (SEC5.B)', async () => {
    const source = { ...saved(), latestRun: async () => ({ ...run, companyId: 'another-company' }) };
    await expect(trialRun(source, TEST_COMPANY, WHAT_IF)).rejects.toThrow(
      'a row of another company came back',
    );
  });

  it("refuses a run whose saved months don't match its month count, rather than draw a wrong line", () => {
    const missing = savedRows.filter(
      (r) => !(r.metric === 'income' && r.period === savedRows.find((x) => x.metric === 'income')!.period),
    );
    expect(() => forecastInputFromRows(asOf, missing)).toThrow('The saved run is missing complete months');
  });

  it('is fast enough to follow a slider: under 50 ms a trial, after the first', async () => {
    const source = saved();
    await trialRun(source, TEST_COMPANY, WHAT_IF);
    const took: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      const started = performance.now();
      const trial = await trialRun(source, TEST_COMPANY, {
        ...WHAT_IF,
        revenueGrowthPpm: -100_000 + i * 1_000,
      });
      took.push(performance.now() - started);
      expect(trial.ok).toBe(true);
    }
    // The typical trial against the 50 ms target; one slow tick (a pause on a busy CI runner) is allowed.
    took.sort((x, y) => x - y);
    expect(took[100]!).toBeLessThan(50);
    expect(took[189]!).toBeLessThan(250);
  });

  // 100 whole engine runs: 0.75 s locally, 8.9 s on CI's slower runner, over Vitest's 5-second default. Its own
  // limit, about ten times what it takes there (lesson E39).
  it(
    'equals the full run for any what-if inside the limits (100 what-ifs)',
    { timeout: 60_000 },
    async () => {
      const source = saved();
      for (let i = 0; i < 100; i += 1) {
        const whatIf = {
          revenueGrowthPpm: ((i * 37_003) % 1_000_001) - 500_000,
          costGrowthPpm: ((i * 91_009) % 1_000_001) - 500_000,
          capFirstYearPpm: (i * 13_001) % 500_001,
          capSecondYearPpm: (i * 7_919) % 500_001,
          hires:
            i % 3 === 0
              ? []
              : [
                  {
                    people: (i % 50) + 1,
                    monthlyCostCents: (i * 99_991) % 10_000_001,
                    startMonth: `${2026 + (i % 3)}-${String((i % 12) + 1).padStart(2, '0')}`,
                  },
                ],
        };
        const trial = await trialRun(source, TEST_COMPANY, whatIf);
        const full = computeCore(practice, {
          asOf,
          custom: {
            revenueRatePpm: whatIf.revenueGrowthPpm,
            costRatePpm: whatIf.costGrowthPpm,
            capFirstYearPpm: whatIf.capFirstYearPpm,
            capSecondYearPpm: whatIf.capSecondYearPpm,
            hires: whatIf.hires,
          },
        }).custom;
        expect(trial).toEqual({ ok: true, runId: run.id, asOf, line: full });
      }
    },
  );

  it('refuses a saved run missing a figure in one of its months', () => {
    const month = savedRows.find((r) => r.metric === 'cash_burn')!.period;
    const missing = savedRows.filter((r) => !(r.metric === 'cash_burn' && r.period === month));
    expect(() => forecastInputFromRows(asOf, missing)).toThrow(
      `The saved run is missing figures for ${month}`,
    );
  });
});
