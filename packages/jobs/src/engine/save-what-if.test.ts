// S10.2.2, S10.6.3 · Saving a what-if with a reason, on the server (S10 chunk D). Arnav's test points (30
// Nov 2026, "All five below"), the server's share:
//   2. it checks the person, the what-if and the reason, runs the full engine on today's numbers, tries
//      again once when two saves clash, and logs every refused save;
//   3. the prediction the database stores comes from the run's own what-if line, worked out by hand on the
//      practice company below;
//   4. the saved run's Base, Best and Worst (and every number that isn't the what-if's) are identical to a
//      run with no what-if, and the what-if line is there too.
import { computeCore, coreResultRows, type ResultRow } from '@stratiq/engine';
import type { StoredWhatIf } from '@stratiq/db/decisions';
import { describe, expect, it } from 'vitest';
import type { LoadedInputs } from './load';
import { practiceInputs } from './practice.testing';
import {
  saveWhatIf,
  VersionTaken,
  type CustomChangeRecord,
  type SaveWhatIfDeps,
  type SavedCustomChange,
} from './save-what-if';

const COMPANY = 'c0000000-0000-4000-8000-00000000000a';
const OWNER = 'a0000000-0000-4000-8000-000000000001';
const asOf = '2026-11-19';
const loaded = (): LoadedInputs => ({ inputs: practiceInputs(), dataVersion: 'quickbooks:sync-1' });

interface Pretend {
  role?: string | null;
  latest?: { version: number; stored: StoredWhatIf } | null;
  load?: () => Promise<LoadedInputs | null>;
  /** How many saves clash before one goes through. */
  clashes?: number;
  /** The choices the other person saved in a clash; the defaults if not given. */
  clashWith?: StoredWhatIf;
}

function pretend(options: Pretend = {}) {
  const saves: CustomChangeRecord[] = [];
  const refusals: { companyId: string; actorId: string; why: string[] }[] = [];
  let clashes = options.clashes ?? 0;
  let latest = options.latest ?? null;
  const deps: SaveWhatIfDeps = {
    roleOf: async () => (options.role === undefined ? 'owner' : options.role),
    latestVersion: async () => latest,
    load: options.load ?? (async () => loaded()),
    saveCustomChange: async (change): Promise<SavedCustomChange> => {
      saves.push(change);
      if (clashes > 0) {
        clashes -= 1;
        // Someone else saved the version this save wanted.
        latest = { version: change.version, stored: options.clashWith ?? { ...NO_CHANGE } };
        throw new VersionTaken();
      }
      return {
        version: change.version,
        assumptionSetId: `set-${change.version}`,
        engineRunId: `run-${change.version}`,
        decisionEventId: `event-${change.version}`,
        changes: ['revenue_growth'],
        prediction: null,
      };
    },
    logRefusal: async (companyId, actorId, why) => {
      refusals.push({ companyId, actorId, why });
    },
  };
  return { deps, saves, refusals };
}

const NO_CHANGE: StoredWhatIf = {
  revenue_growth_ppm: null,
  cost_growth_ppm: null,
  cap_first_year_ppm: null,
  cap_second_year_ppm: null,
  hires: [],
};

const HIRING = {
  revenueGrowthPpm: 50_000,
  capFirstYearPpm: 250_000,
  hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
};
const REASON = 'Hiring two engineers in March if the seed closes';

const save = (deps: SaveWhatIfDeps, whatIf: unknown = HIRING, reason: unknown = REASON) =>
  saveWhatIf(deps, { companyId: COMPANY, actorId: OWNER, whatIf, reason });

const asOfRow = (rows: ResultRow[], metric: string, scenario: string) =>
  rows.find((r) => r.metric === metric && r.scenario === scenario && r.period === 'as-of')?.value;

describe('saving a what-if: who, what and why are checked first', () => {
  it.each(['member', 'viewer', null])('refuses a %s, writes nothing and logs the attempt', async (role) => {
    const { deps, saves, refusals } = pretend({ role });
    const outcome = await save(deps);
    expect(outcome).toEqual({
      status: 'refused',
      problems: ['Only the owner, an admin or the Advisor (CFO) can save a what-if.'],
    });
    expect(saves).toEqual([]);
    expect(refusals).toEqual([{ companyId: COMPANY, actorId: OWNER, why: ['role'] }]);
  });

  it('an admin may save', async () => {
    const { deps, saves } = pretend({ role: 'admin' });
    expect(await save(deps)).toMatchObject({ status: 'saved', version: 1 });
    expect(saves).toHaveLength(1);
  });

  it('refuses inputs outside the list and a missing reason together, in plain words, and logs which checks failed', async () => {
    const { deps, saves, refusals } = pretend();
    const outcome = await save(deps, { revenueGrowthPpm: 50_000, cashFloorCents: 1_000_000 }, ' ');
    expect(outcome).toEqual({
      status: 'refused',
      problems: ['There is no cash floor in V1.', 'A reason of 3 to 500 characters is needed.'],
    });
    expect(saves).toEqual([]);
    // Which checks failed, never what was typed.
    expect(refusals).toEqual([{ companyId: COMPANY, actorId: OWNER, why: ['inputs', 'reason'] }]);
  });

  it('refuses a save that changes nothing since the version in use', async () => {
    const { deps, saves, refusals } = pretend({
      latest: {
        version: 4,
        stored: {
          ...NO_CHANGE,
          revenue_growth_ppm: 50_000,
          cap_first_year_ppm: 250_000,
          hires: [{ people: 2, monthly_cost_cents: 1_200_000, start_month: '2027-03' }],
        },
      },
    });
    expect(await save(deps)).toEqual({
      status: 'refused',
      problems: ['Nothing has changed since version 4.'],
    });
    expect(saves).toEqual([]);
    expect(refusals[0]!.why).toEqual(['unchanged']);
  });

  // Review, 30 Nov: with no version saved, the what-if in use is the defaults.
  it('refuses a first save that is just the defaults (follow Base, the standard caps, no hires)', async () => {
    const { deps, saves, refusals } = pretend();
    expect(await save(deps, {})).toEqual({
      status: 'refused',
      problems: ['Nothing has changed: this is Base, with the standard caps and no hires.'],
    });
    expect(saves).toEqual([]);
    expect(refusals[0]!.why).toEqual(['unchanged']);
  });

  it('refuses when there are no numbers to save a what-if on yet', async () => {
    const { deps, saves, refusals } = pretend({ load: async () => null });
    expect(await save(deps)).toEqual({
      status: 'refused',
      problems: ['There are no numbers to save a what-if on yet.'],
    });
    expect(saves).toEqual([]);
    expect(refusals[0]!.why).toEqual(['no_data']);
  });

  it('refuses when the books are too short to draw a what-if line', async () => {
    // The practice books start on 1 Nov 2024: as of 20 Nov 2024 no month is complete yet.
    const short = practiceInputs();
    const { deps, saves } = pretend({
      load: async () => ({
        inputs: { ...short, company: { ...short.company, data_as_of: '2024-11-20' } },
        dataVersion: 'quickbooks:sync-1',
      }),
    });
    const outcome = await save(deps);
    expect(outcome).toEqual({
      status: 'refused',
      problems: ['There aren’t enough complete months in your books to draw a what-if yet.'],
    });
    expect(saves).toEqual([]);
  });

  it('a refusal is still answered when the audit log can’t be written', async () => {
    const { deps } = pretend({ role: 'member' });
    deps.logRefusal = async () => {
      throw new Error('audit: down');
    };
    expect(await save(deps)).toMatchObject({ status: 'refused' });
  });
});

describe('saving a what-if: the run it makes', () => {
  it('saves the next version, with the full engine on today’s numbers, labelled with that version', async () => {
    const { deps, saves } = pretend({ latest: { version: 2, stored: NO_CHANGE } });
    const outcome = await save(deps);
    expect(outcome).toMatchObject({ status: 'saved', version: 3, engineRunId: 'run-3' });
    const change = saves[0]!;
    expect(change).toMatchObject({
      companyId: COMPANY,
      actorId: OWNER,
      version: 3,
      reason: REASON,
      inputs: {
        revenue_growth_ppm: 50_000,
        cost_growth_ppm: null,
        cap_first_year_ppm: 250_000,
        cap_second_year_ppm: null,
        hires: [{ people: 2, monthly_cost_cents: 1_200_000, start_month: '2027-03' }],
      },
    });
    expect(change.run).toMatchObject({
      companyId: COMPANY,
      trigger: 'custom_saved',
      status: 'succeeded',
      asOf,
      dataVersion: 'quickbooks:sync-1',
      assumptionsVersion: 'L13-L14+custom.v3',
      error: null,
    });
    expect(change.run.inputHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('the reason is saved trimmed', async () => {
    const { deps, saves } = pretend();
    await save(deps, HIRING, `   ${REASON}  `);
    expect(saves[0]!.reason).toBe(REASON);
  });

  // Test point 4.
  it('every number that isn’t the what-if’s is identical to a run with no what-if, and the what-if line is there', async () => {
    const { deps, saves } = pretend();
    await save(deps);
    const rows = saves[0]!.run.results;
    const withoutWhatIf = coreResultRows(computeCore(practiceInputs(), { asOf }));
    expect(rows.filter((r) => r.scenario !== 'custom')).toEqual(withoutWhatIf);
    expect(rows.filter((r) => r.scenario === 'base').length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.scenario === 'best').length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.scenario === 'worst').length).toBeGreaterThan(0);
    // 24 months of the line's eight monthly forecast numbers plus its hire cost, and its eight as-of numbers.
    expect(rows.filter((r) => r.scenario === 'custom')).toHaveLength(24 * 9 + 8);
  });

  // Test point 3, by hand. The practice company on 19 Nov 2026 has $736,461.49 available. Its forecast
  // starts from the last complete month, October 2026 (ADR-0101): $21,178.65 of cash revenue and
  // $93,954.39 of cash burn, a net burn of $72,775.74. With both growths at 0% and no hires, every month
  // is the same:
  //   November (11 of its 30 days left): 73,646,149 − 7,277,574 × 11/30 → 70,977,705 cents;
  //   then −7,277,574 a month: after 9 more months (August 2027) 5,479,539; after 10 (September 2027)
  //   −1,798,035, so the money runs out in September 2027, the 11th forecast month;
  //   the lowest balance is the 24th month, October 2028: 70,977,705 − 23 × 7,277,574 = −96,406,497.
  it('the run carries the what-if’s runway and lowest balance the prediction is read from, worked out by hand', async () => {
    const { deps, saves } = pretend();
    await save(deps, { revenueGrowthPpm: 0, costGrowthPpm: 0 }, 'What if nothing grows at all');
    const rows = saves[0]!.run.results;
    expect(asOfRow(rows, 'projected_runway_status:runs_out', 'custom')).toBe(1);
    expect(asOfRow(rows, 'projected_runway_month', 'custom')).toBe(202709);
    expect(asOfRow(rows, 'projected_runway_months_from_now', 'custom')).toBe(11);
    expect(asOfRow(rows, 'lowest_projected_balance', 'custom')).toBe(-96_406_497);
    expect(asOfRow(rows, 'lowest_projected_balance_month', 'custom')).toBe(202810);
  });
});

describe('saving a what-if: two saves at once', () => {
  it('when its version was just taken, tries once more with the next one', async () => {
    const { deps, saves } = pretend({ latest: { version: 1, stored: NO_CHANGE }, clashes: 1 });
    const outcome = await save(deps);
    expect(saves.map((s) => [s.version, s.run.assumptionsVersion])).toEqual([
      [2, 'L13-L14+custom.v2'],
      [3, 'L13-L14+custom.v3'],
    ]);
    // The screen can say it was saved after someone else's version 2.
    expect(outcome).toMatchObject({ status: 'saved', version: 3, savedAfterVersion: 2 });
    // The second try saves the same numbers: only the version and its label move.
    expect(saves[1]!.run.results).toEqual(saves[0]!.run.results);
  });

  it('a save with no clash says so', async () => {
    const { deps } = pretend();
    expect(await save(deps)).toMatchObject({ status: 'saved', version: 1, savedAfterVersion: null });
  });

  it('when the person who got in first saved the very same choices, it doesn’t save them again', async () => {
    const { deps, saves, refusals } = pretend({
      clashes: 1,
      clashWith: {
        ...NO_CHANGE,
        revenue_growth_ppm: 50_000,
        cap_first_year_ppm: 250_000,
        hires: [{ people: 2, monthly_cost_cents: 1_200_000, start_month: '2027-03' }],
      },
    });
    expect(await save(deps)).toEqual({
      status: 'refused',
      problems: ['Nothing has changed since version 1.'],
    });
    expect(saves).toHaveLength(1);
    expect(refusals[0]!.why).toEqual(['unchanged']);
  });

  it('when it clashes twice, says so in plain words and leaves nothing half-saved', async () => {
    const { deps, saves } = pretend({ clashes: 2 });
    expect(await save(deps)).toEqual({
      status: 'clash',
      message: 'Someone just saved a change. Reload to see it, then try again.',
    });
    expect(saves).toHaveLength(2);
  });

  it('any other database failure goes up, so the caller answers with an error', async () => {
    const { deps } = pretend();
    deps.saveCustomChange = async () => {
      throw new Error('engine.save: the what-if could not be saved (23514)');
    };
    await expect(save(deps)).rejects.toThrow('engine.save: the what-if could not be saved (23514)');
  });
});
