// S10.2.1 · Every run redraws the company's latest saved what-if on its new numbers (Arnav, 30 Nov 2026:
// "Redraw on new numbers"), saved under the scenario `custom` and labelled with its version; a company
// with no saved what-if gets exactly the run it got before (S10 chunk C, "All four below").
import type { Db } from '@stratiq/db';
import { computeCore, coreResultRows } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import { supabaseSavedWhatIf } from './deps';
import type { LoadedInputs } from './load';
import { practiceInputs } from './practice.testing';
import { runEngineForCompany, type EngineRunDeps, type EngineRunRecord, type SavedWhatIf } from './run';

const asOf = '2026-11-19';
const loaded = (): LoadedInputs => ({ inputs: practiceInputs(), dataVersion: 'quickbooks:sync-1' });

function pretend(savedWhatIf: () => Promise<SavedWhatIf | null>) {
  const saved: EngineRunRecord[] = [];
  const deps: EngineRunDeps = {
    load: async () => loaded(),
    savedWhatIf: () => savedWhatIf(),
    save: async (run) => {
      saved.push(run);
      return `run-${saved.length}`;
    },
  };
  return { deps, saved };
}

const VERSION_3: SavedWhatIf = {
  version: 3,
  inputs: {
    revenueRatePpm: 50_000,
    capFirstYearPpm: 250_000,
    hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
  },
};

describe('the run job and the saved what-if', () => {
  it('redraws the latest saved what-if on the new numbers and labels the run with its version', async () => {
    const { deps, saved } = pretend(async () => VERSION_3);
    await runEngineForCompany(deps, { companyId: 'practice-company', trigger: 'nightly' });
    const expected = coreResultRows(computeCore(practiceInputs(), { asOf, custom: VERSION_3.inputs }));
    expect(saved[0]!.assumptionsVersion).toBe('L13-L14+custom.v3');
    expect(saved[0]!.results).toEqual(expected);
    expect(saved[0]!.results.some((r) => r.scenario === 'custom')).toBe(true);
  });

  it('leaves every other number exactly as a run with no what-if', async () => {
    const withWhatIf = pretend(async () => VERSION_3);
    const without = pretend(async () => null);
    await runEngineForCompany(withWhatIf.deps, { companyId: 'practice-company', trigger: 'nightly' });
    await runEngineForCompany(without.deps, { companyId: 'practice-company', trigger: 'nightly' });
    expect(withWhatIf.saved[0]!.results.filter((r) => r.scenario !== 'custom')).toEqual(
      without.saved[0]!.results,
    );
  });

  it('with no saved what-if, saves the run it always did', async () => {
    const { deps, saved } = pretend(async () => null);
    await runEngineForCompany(deps, { companyId: 'practice-company', trigger: 'nightly' });
    expect(saved[0]!.assumptionsVersion).toBe('L13-L14');
    expect(saved[0]!.results).toEqual(coreResultRows(computeCore(practiceInputs(), { asOf })));
  });

  // A what-if is chart only: whatever goes wrong with it, the real numbers are still saved (review, 30 Nov).
  it('a saved what-if that cannot be read leaves the real run whole, saved without a what-if line', async () => {
    const { deps, saved } = pretend(async () => {
      throw new Error('engine.load: the saved what-if could not be read (PGRST301)');
    });
    const outcome = await runEngineForCompany(deps, { companyId: 'practice-company', trigger: 'nightly' });
    expect(outcome).toMatchObject({ status: 'succeeded' });
    expect(saved[0]!.assumptionsVersion).toBe('L13-L14');
    expect(saved[0]!.results).toEqual(coreResultRows(computeCore(practiceInputs(), { asOf })));
  });

  it('a saved what-if the engine cannot work out (far beyond the limits) leaves the real run whole too', async () => {
    // 400% a month for 24 months, both caps at 500%: revenue passes what whole cents can hold, so the engine
    // refuses it.
    const extreme = {
      revenueRatePpm: 4_000_000,
      capFirstYearPpm: 5_000_000,
      capSecondYearPpm: 5_000_000,
      hires: [],
    };
    expect(() => computeCore(practiceInputs(), { asOf, custom: extreme })).toThrow();
    const { deps, saved } = pretend(async () => ({
      version: 4,
      inputs: {
        revenueRatePpm: 4_000_000,
        capFirstYearPpm: 5_000_000,
        capSecondYearPpm: 5_000_000,
        hires: [],
      },
    }));
    const outcome = await runEngineForCompany(deps, { companyId: 'practice-company', trigger: 'nightly' });
    expect(outcome).toMatchObject({ status: 'succeeded' });
    expect(saved[0]!.assumptionsVersion).toBe('L13-L14');
    expect(saved[0]!.results).toEqual(coreResultRows(computeCore(practiceInputs(), { asOf })));
  });
});

describe('reading the saved what-if on Postgres', () => {
  function pretendDb(reply: { data: unknown; error: unknown }) {
    const calls: unknown[][] = [];
    const chain: Record<string, (...args: unknown[]) => unknown> = {};
    for (const step of ['from', 'select', 'eq', 'order', 'limit'])
      chain[step] = (...args) => {
        calls.push([step, ...args]);
        return chain;
      };
    chain.maybeSingle = async () => reply;
    return { db: chain as unknown as Db, calls };
  }

  it('takes the newest version of the company and hands the engine its inputs', async () => {
    const { db, calls } = pretendDb({
      data: {
        version: 3,
        revenue_growth_ppm: 50_000,
        cost_growth_ppm: null,
        cap_first_year_ppm: 250_000,
        cap_second_year_ppm: null,
        hires: [{ people: 2, monthly_cost_cents: 1_200_000, start_month: '2027-03' }],
      },
      error: null,
    });
    expect(await supabaseSavedWhatIf(db)('c0000000-0000-4000-8000-00000000000a')).toEqual(VERSION_3);
    expect(calls).toEqual([
      ['from', 'assumption_sets'],
      [
        'select',
        'version, revenue_growth_ppm, cost_growth_ppm, cap_first_year_ppm, cap_second_year_ppm, hires',
      ],
      ['eq', 'company_id', 'c0000000-0000-4000-8000-00000000000a'],
      ['order', 'version', { ascending: false }],
      ['limit', 1],
    ]);
  });

  it('is null when the company has saved no what-if', async () => {
    const { db } = pretendDb({ data: null, error: null });
    expect(await supabaseSavedWhatIf(db)('c0000000-0000-4000-8000-00000000000a')).toBeNull();
  });

  it('fails loudly, naming only the error code', async () => {
    const { db } = pretendDb({ data: null, error: { code: 'PGRST301', message: 'reason: Hiring two' } });
    await expect(supabaseSavedWhatIf(db)('c0000000-0000-4000-8000-00000000000a')).rejects.toThrow(
      'engine.load: the saved what-if could not be read (PGRST301)',
    );
  });
});
