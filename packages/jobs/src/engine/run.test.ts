// S8.4.4, S8.4.5 · The run job on a pretend database: a run is worked out once and saved with every
// result; a run that fails is saved with its reason, so the previous one stays the latest.
import { RULES_VERSION, computeCore, coreResultRows, type EngineInputs } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import type { LoadedInputs } from './load';
import { practiceInputs } from './practice.testing';
import { runEngineForCompany, triggerOf, type EngineRunDeps, type EngineRunRecord } from './run';

function pretend(load: () => Promise<LoadedInputs | null>) {
  const saved: EngineRunRecord[] = [];
  const deps: EngineRunDeps = {
    load: () => load(),
    save: async (run) => {
      saved.push(run);
      return `run-${saved.length}`;
    },
  };
  return { deps, saved };
}

const loaded = (inputs: EngineInputs = practiceInputs()): LoadedInputs => ({
  inputs,
  dataVersion: 'quickbooks:sync-1,stripe:sync-2',
});

describe('the engine run job (S8.4.4)', () => {
  it('works the numbers out once and saves the run with every result and its sources', async () => {
    const { deps, saved } = pretend(async () => loaded());
    const outcome = await runEngineForCompany(deps, { companyId: 'practice-company', trigger: 'nightly' });

    const inputs = practiceInputs();
    const expected = coreResultRows(computeCore(inputs, { asOf: '2026-11-19' }));
    expect(outcome).toEqual({ status: 'succeeded', runId: 'run-1', results: expected.length });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      companyId: 'practice-company',
      trigger: 'nightly',
      status: 'succeeded',
      asOf: '2026-11-19',
      dataVersion: 'quickbooks:sync-1,stripe:sync-2',
      rulesVersion: RULES_VERSION,
      assumptionsVersion: 'L13-L14',
      error: null,
    });
    expect(saved[0]!.inputHash).toMatch(/^[0-9a-f]{64}$/);
    expect(saved[0]!.results).toEqual(expected);
  });

  it('fingerprints its inputs: the same rows give the same fingerprint, a changed row a new one', async () => {
    const first = pretend(async () => loaded());
    const again = pretend(async () => loaded());
    const changedInputs = practiceInputs();
    changedInputs.ledgerLines = changedInputs.ledgerLines.slice(1);
    const changed = pretend(async () => loaded(changedInputs));
    for (const p of [first, again, changed])
      await runEngineForCompany(p.deps, { companyId: 'practice-company', trigger: 'manual' });
    expect(again.saved[0]!.inputHash).toBe(first.saved[0]!.inputHash);
    expect(changed.saved[0]!.inputHash).not.toBe(first.saved[0]!.inputHash);
  });

  it('does nothing before any data has been loaded', async () => {
    const { deps, saved } = pretend(async () => null);
    expect(await runEngineForCompany(deps, { companyId: 'new-co', trigger: 'first_load' })).toEqual({
      status: 'skipped',
      reason: 'no data has been loaded yet',
    });
    expect(saved).toEqual([]);
  });
});

describe('a run that fails (S8.4.5)', () => {
  it('is saved with its reason and no results when the books can’t be read', async () => {
    const { deps, saved } = pretend(async () => {
      throw new Error('engine.load: qb_ledger_lines could not be read (57014)');
    });
    const outcome = await runEngineForCompany(deps, { companyId: 'acme', trigger: 'nightly' });
    expect(outcome).toEqual({
      status: 'failed',
      runId: 'run-1',
      error: 'Reading the books: engine.load: qb_ledger_lines could not be read (57014)',
    });
    expect(saved[0]).toMatchObject({
      companyId: 'acme',
      status: 'failed',
      asOf: null,
      inputHash: null,
      results: [],
      rulesVersion: RULES_VERSION,
    });
  });

  it('is saved with its reason when the numbers can’t be worked out', async () => {
    const broken = practiceInputs();
    broken.company = { ...broken.company, covered_from: '2027-01-01' }; // after the as-of date
    const { deps, saved } = pretend(async () => loaded(broken));
    const outcome = await runEngineForCompany(deps, { companyId: 'practice-company', trigger: 'refresh' });
    expect(outcome).toMatchObject({ status: 'failed', runId: 'run-1' });
    expect(saved[0]!.error).toMatch(/^Working out the numbers: covered_from 2027-01-01 is after/);
    expect(saved[0]).toMatchObject({ status: 'failed', asOf: '2026-11-19', results: [] });
  });

  it('is retried, not recorded, when the database can’t save it at all', async () => {
    const deps: EngineRunDeps = {
      load: async () => loaded(),
      save: async () => {
        throw new Error('save_engine_run failed (08006)');
      },
    };
    await expect(runEngineForCompany(deps, { companyId: 'acme', trigger: 'nightly' })).rejects.toThrow(
      /08006/,
    );
  });
});

describe('what started a run', () => {
  it('is the sync that asked for it: the first load, the nightly sync or "Refresh now" (Arnav, 29 Nov)', () => {
    expect(triggerOf({ companyId: 'a', trigger: 'first_load' })).toBe('first_load');
    expect(triggerOf({ companyId: 'a', trigger: 'refresh' })).toBe('refresh');
    expect(triggerOf({ companyId: 'a', trigger: 'nightly' })).toBe('nightly');
  });

  it('is "manual" for a request that names nothing it knows', () => {
    expect(triggerOf({ companyId: 'a' })).toBe('manual');
    expect(triggerOf({ companyId: 'a', trigger: 'dinner' })).toBe('manual');
  });
});
