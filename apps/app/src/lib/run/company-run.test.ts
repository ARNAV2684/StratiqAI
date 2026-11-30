// S9 chunk A · Which numbers a company gets, and that its saved numbers reach the screens intact
// (Arnav, 30 Nov 2026: the seams "Which numbers a company gets" and "Saved numbers reach the screens intact").
// The read API runs on a pretend database. Every expected value is a literal written here, never recomputed.
import type {
  EngineReadSource,
  EngineRunInfo,
  ResultFilter,
  RunAttempt,
  RunAttemptSource,
  SavedResult,
} from '@stratiq/db/engine-runs';
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { companyRun, PRACTICE_CO_ID } from './company-run';

const SANDBOX = { id: 'a6bfe6bd-0000-4000-8000-000000000001', name: 'Sandbox Co', isTest: true };
const REAL = { id: 'c0000000-0000-4000-8000-00000000000b', name: 'Acme, Inc.', isTest: false };

const RUN: EngineRunInfo = {
  id: 'run-7',
  companyId: REAL.id,
  createdAt: '2026-11-30T02:05:00Z',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-11-29',
  dataVersion: 'quickbooks:4,stripe:9',
  rulesVersion: '2026.11.29-1',
  assumptionsVersion: 'L13-L14',
  inputHash: null,
  resultCount: 4,
};

const ROWS: SavedResult[] = [
  { metric: 'cash_month_end', period: '2026-10', scenario: '', value: 79340200, unit: 'cents', label: '' },
  {
    metric: 'forecast_ending_cash',
    period: '2027-01',
    scenario: 'worst',
    value: 61200000,
    unit: 'cents',
    label: '',
  },
  {
    metric: 'runway_projected',
    period: 'as-of',
    scenario: 'base',
    value: null,
    unit: 'unavailable',
    label: '',
  },
  {
    metric: 'expense_by_vendor:qb:vendor:56',
    period: '2026-10',
    scenario: '',
    value: 450000,
    unit: 'cents',
    label: 'Amazon Web Services',
  },
];

/** A pretend database holding one real company's one successful run; it records what was asked. */
function pretend(runs: Record<string, EngineRunInfo> = { [REAL.id]: RUN }) {
  const asked: string[] = [];
  const source: EngineReadSource = {
    async latestRun(companyId) {
      asked.push(`latestRun ${companyId}`);
      return runs[companyId] ?? null;
    },
    async results(companyId: string, runId: string, filter: ResultFilter) {
      asked.push(`results ${companyId} ${runId} ${JSON.stringify(filter)}`);
      return companyId === REAL.id && runId === RUN.id ? ROWS : [];
    },
    async sourcePage() {
      return null;
    },
    async sourceRows() {
      return [];
    },
    async runSourceIds() {
      return [];
    },
  };
  return { source, asked };
}

describe('which numbers a company gets', () => {
  it('the practice company gets the practice run, without asking the database', async () => {
    const { source, asked } = pretend();
    const got = await companyRun(source, { id: PRACTICE_CO_ID, name: 'Practice Co', isTest: true });
    expect(got).toEqual({ state: 'ready', run: practiceRun });
    expect(asked).toEqual([]);
  });

  it('the practice company is known by its fixed ID only, never by being a test company', async () => {
    const { source } = pretend();
    expect(await companyRun(source, SANDBOX)).toEqual({ state: 'reading' });
  });

  it('a company with no successful run is still being read: no numbers at all', async () => {
    const { source, asked } = pretend();
    const got = await companyRun(source, { ...REAL, id: 'c0000000-0000-4000-8000-0000000000ff' });
    expect(got).toEqual({ state: 'reading' });
    expect(asked).toEqual(['latestRun c0000000-0000-4000-8000-0000000000ff']);
  });

  it('a company with a successful run gets its own run, read for that company and that run', async () => {
    const { source, asked } = pretend();
    const got = await companyRun(source, REAL);
    expect(got.state).toBe('ready');
    expect(asked).toEqual([`latestRun ${REAL.id}`, `results ${REAL.id} run-7 {}`]);
    if (got.state !== 'ready') return;
    expect(got.run.meta.is_mock).toBe(false);
    expect(got.run.facts.is_mock).toBe(false);
  });
});

describe('saved numbers reach the screens intact', () => {
  it('maps the run record and the company onto the shape the screens read', async () => {
    const got = await companyRun(pretend().source, REAL);
    if (got.state !== 'ready') throw new Error('expected a run');
    expect(got.run.meta).toEqual({
      run_id: 'run-7',
      created_at: '2026-11-30T02:05:00Z',
      trigger: 'nightly',
      status: 'succeeded',
      data_version: 'quickbooks:4,stripe:9',
      rules_version: '2026.11.29-1',
      assumptions_version: 'L13-L14',
      input_hash: '',
      is_mock: false,
    });
    expect(got.run.company).toEqual({
      company_id: REAL.id,
      name: 'Acme, Inc.',
      currency: 'usd',
      is_test_company: false,
      covered_from: '',
      data_as_of: '2026-11-29',
    });
  });

  it('every saved number arrives with its month, case, unit and name, unchanged', async () => {
    const got = await companyRun(pretend().source, REAL);
    if (got.state !== 'ready') throw new Error('expected a run');
    expect(got.run.results).toEqual([
      {
        metric: 'cash_month_end',
        period: '2026-10',
        scenario: '',
        value: 79340200,
        unit: 'cents',
        label: '',
        sources: [],
      },
      {
        metric: 'forecast_ending_cash',
        period: '2027-01',
        scenario: 'worst',
        value: 61200000,
        unit: 'cents',
        label: '',
        sources: [],
      },
      {
        metric: 'runway_projected',
        period: 'as-of',
        scenario: 'base',
        value: null,
        unit: 'unavailable',
        label: '',
        sources: [],
      },
      {
        metric: 'expense_by_vendor:qb:vendor:56',
        period: '2026-10',
        scenario: '',
        value: 450000,
        unit: 'cents',
        label: 'Amazon Web Services',
        sources: [],
      },
    ]);
  });

  it('a real run carries no practice facts: every list is empty and nothing is counted', async () => {
    const got = await companyRun(pretend().source, REAL);
    if (got.state !== 'ready') throw new Error('expected a run');
    const f = got.run.facts;
    expect(f.tiles).toEqual({});
    expect([
      f.insights,
      f.landed,
      f.ai_cloud_spend,
      f.actions,
      f.memories,
      f.what_ifs,
      f.track_record.items,
    ]).toEqual([[], [], [], [], [], [], []]);
    expect(f.trust).toEqual({ synced_at: '', rows_matched: 0, checks_passed: 0, need_you: 0, fine: 0 });
  });

  it('a row in a case or unit the screens do not know is refused, not guessed', async () => {
    const odd = pretend();
    const source: EngineReadSource = {
      ...odd.source,
      async results() {
        return [
          { metric: 'mrr', period: '2026-10', scenario: 'stretch', value: 1, unit: 'cents', label: '' },
        ];
      },
    };
    await expect(companyRun(source, REAL)).rejects.toThrow(/scenario "stretch"/);
  });

  // S10's design (docs/engine/assumptions.md): a saved what-if adds `custom` rows to every run, and every read for
  // the cards, today's numbers, Base, Best and Worst leaves them out. They must never break the screens.
  it('a saved what-if (Custom) row is left out, and every other row still arrives', async () => {
    const withCustom = pretend();
    const source: EngineReadSource = {
      ...withCustom.source,
      async results() {
        return [
          ...ROWS,
          {
            metric: 'forecast_ending_cash',
            period: '2027-01',
            scenario: 'custom',
            value: 55500000,
            unit: 'cents',
            label: '',
          },
        ];
      },
    };
    const got = await companyRun(source, REAL);
    if (got.state !== 'ready') throw new Error('expected a run');
    expect(got.run.results).toHaveLength(4);
    expect(got.run.results.map((r) => r.scenario)).toEqual(['', 'worst', 'base', '']);
  });
});

// S9 piece F (Arnav, 1 Dec 2026, the seam "Failed update shows the note"): the newest run is read whatever its
// status, for the company asked about only; a failed one newer than the last good run comes back as `failedAt`.
describe('a failed latest update', () => {
  const newest = (over: Partial<RunAttempt>): RunAttemptSource & { asked: string[] } => {
    const asked: string[] = [];
    return {
      asked,
      async newestRun(companyId) {
        asked.push(companyId);
        return companyId === REAL.id
          ? { id: 'run-8', companyId, createdAt: '2026-12-01T02:05:00Z', status: 'failed', ...over }
          : null;
      },
    };
  };

  it('keeps the last good run and says when the newer update failed', async () => {
    const attempts = newest({});
    const got = await companyRun(pretend().source, REAL, attempts);
    expect(got.state).toBe('ready');
    expect(got.failedAt).toBe('2026-12-01T02:05:00Z');
    if (got.state === 'ready') expect(got.run.meta.run_id).toBe('run-7');
    expect(attempts.asked).toEqual([REAL.id]);
  });

  it('says nothing when the newest run is the good one', async () => {
    const got = await companyRun(
      pretend().source,
      REAL,
      newest({ id: 'run-7', createdAt: RUN.createdAt, status: 'succeeded' }),
    );
    expect(got.failedAt).toBeUndefined();
  });

  it('a failed first load stays "still reading", with when it failed', async () => {
    const got = await companyRun(pretend({}).source, REAL, newest({}));
    expect(got).toEqual({ state: 'reading', failedAt: '2026-12-01T02:05:00Z' });
  });

  it('the practice company never reads runs, failed or not', async () => {
    const attempts = newest({});
    await companyRun(pretend().source, { id: PRACTICE_CO_ID, name: 'Practice Co', isTest: true }, attempts);
    expect(attempts.asked).toEqual([]);
  });

  it('if the failed-update read itself fails, the numbers still show, with no note', async () => {
    const broken: RunAttemptSource = {
      async newestRun() {
        throw new Error('network');
      },
    };
    const got = await companyRun(pretend().source, REAL, broken);
    expect(got.state).toBe('ready');
    expect(got.failedAt).toBeUndefined();
  });
});
