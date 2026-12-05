import { describe, expect, it } from 'vitest';
import { ENGINE_RUN_EVENT, engineRunRequested } from '../engine/run';
import { ENGINE_RUN_FUNCTION, readFinished, runChecksJob, SYNC_FUNCTIONS, type ChecksJobDeps } from './job';
import type { RunRecord } from './load';
import { COMPANY, NOW, RUN, facts, memoryStore, practiceSource } from './memory.testing';

const GOOD: RunRecord = {
  id: RUN,
  companyId: COMPANY,
  createdAt: '2026-11-20T05:00:00Z',
  status: 'succeeded',
  asOf: '2026-11-19',
};
const BAD: RunRecord = {
  id: 'run-bad',
  companyId: COMPANY,
  createdAt: '2026-11-21T05:00:00Z',
  status: 'failed',
  asOf: null,
};

function deps(
  store = memoryStore(),
  over: Parameters<typeof facts>[0] = {},
): ChecksJobDeps & { list: ReturnType<typeof memoryStore> } {
  const runs = new Map([GOOD, BAD].map((r) => [r.id, r]));
  return {
    facts: facts({ run: async (id) => runs.get(id) ?? null, ...over }),
    engine: practiceSource().source,
    store: store.store,
    list: store,
  };
}

/** Demo 1 (S13 page, chunk C): what the practice company's run raises. */
const DEMO_ONE = [
  'customer_concentration',
  'good_news',
  'growth_capped', // Base's whole-history revenue growth is capped in the second year (ADR-0101)
  'non_usd_left_out',
  'possible_duplicate',
  'setup_entry',
];

describe('readFinished (Inngest function.finished)', () => {
  it('reads an engine run that succeeded or failed by the run ID in its own result', () => {
    expect(
      readFinished({
        function_id: ENGINE_RUN_FUNCTION,
        run_id: 'x',
        result: { status: 'succeeded', runId: 'r1', results: 9 },
      }),
    ).toEqual({
      kind: 'engine-run',
      runId: 'r1',
      status: 'succeeded',
    });
    expect(
      readFinished({
        function_id: ENGINE_RUN_FUNCTION,
        result: { status: 'failed', runId: 'r2', error: 'e' },
      }),
    ).toEqual({
      kind: 'engine-run',
      runId: 'r2',
      status: 'failed',
    });
  });

  it('reads a crashed engine run by the company in its request, and a skipped one as nothing', () => {
    const event = { data: { companyId: COMPANY, trigger: 'nightly' } };
    expect(readFinished({ function_id: ENGINE_RUN_FUNCTION, error: { message: 'x' }, event })).toEqual({
      kind: 'engine-run-unsaved',
      companyId: COMPANY,
    });
    expect(readFinished({ function_id: ENGINE_RUN_FUNCTION, error: { message: 'x' } })).toEqual({
      kind: 'engine-run-unsaved',
      companyId: null,
    });
    expect(
      readFinished({ function_id: ENGINE_RUN_FUNCTION, result: { status: 'skipped', reason: 'r' } }),
    ).toEqual({
      kind: 'engine-run-skipped',
    });
  });

  it('reads both syncs, with or without a result', () => {
    for (const fn of SYNC_FUNCTIONS) {
      expect(readFinished({ function_id: fn, result: { status: 'succeeded', syncRunId: 's1' } })).toEqual({
        kind: 'sync',
        syncRunId: 's1',
        companyId: null,
      });
      expect(
        readFinished({ function_id: fn, error: { message: 'x' }, event: { data: { companyId: COMPANY } } }),
      ).toEqual({
        kind: 'sync',
        syncRunId: null,
        companyId: COMPANY,
      });
    }
  });

  it('ignores other jobs and anything that is not an object', () => {
    expect(readFinished({ function_id: 'stratiqai-hello', result: {} })).toEqual({ kind: 'other' });
    expect(readFinished(null)).toEqual({ kind: 'other' });
    expect(readFinished('x')).toEqual({ kind: 'other' });
  });
});

describe('runChecksJob (S13.1.4, S13.2.2)', () => {
  it('after a good run: opens demo 1’s items, then never a second one for the same problem', async () => {
    const d = deps();
    const first = await runChecksJob(d, { kind: 'engine-run', runId: RUN, status: 'succeeded' }, NOW);
    expect(first).toEqual({ status: 'checked', companyId: COMPANY, opened: 6, refreshed: 0, resolved: 0 });
    expect(d.list.items.map((i) => i.rule).sort()).toEqual(DEMO_ONE);

    const again = await runChecksJob(d, { kind: 'engine-run', runId: RUN, status: 'succeeded' }, NOW);
    expect(again).toEqual({ status: 'checked', companyId: COMPANY, opened: 0, refreshed: 6, resolved: 0 });
    expect(d.list.items).toHaveLength(6);
  });

  it('after a failed run: raises "engine run failed" only and leaves the rest of the list alone', async () => {
    const d = deps();
    await runChecksJob(d, { kind: 'engine-run', runId: RUN, status: 'succeeded' }, NOW);
    const failed = await runChecksJob(d, { kind: 'engine-run', runId: 'run-bad', status: 'failed' }, NOW);
    expect(failed).toEqual({ status: 'checked', companyId: COMPANY, opened: 1, refreshed: 0, resolved: 0 });
    expect(
      d.list.items
        .filter((i) => i.status === 'open')
        .map((i) => i.rule)
        .sort(),
    ).toEqual([...DEMO_ONE, 'engine_run_failed'].sort());
  });

  it('closes "engine run failed" by itself once a run succeeds', async () => {
    const store = memoryStore([
      { id: 'old', rule: 'engine_run_failed', key: 'engine_run_failed:company', status: 'open' },
    ]);
    // The good run is newer than the failed one here, so `failedUpdate` finds nothing to warn about.
    const newerGood: RunRecord = { ...GOOD, createdAt: '2026-11-22T05:00:00Z' };
    const d = deps(store, { run: async (id) => (id === RUN ? newerGood : null) });
    d.engine = { ...d.engine, latestRun: async () => null };
    const out = await runChecksJob(d, { kind: 'engine-run', runId: RUN, status: 'succeeded' }, NOW);
    expect(out).toMatchObject({ status: 'checked', resolved: 1 });
    expect(store.items.find((i) => i.id === 'old')?.status).toBe('resolved');
  });

  it('after a run that could not be saved: reads the newest run of the company in the request', async () => {
    const d = deps(memoryStore(), { newestRun: async () => BAD });
    const out = await runChecksJob(d, { kind: 'engine-run-unsaved', companyId: COMPANY }, NOW);
    expect(out).toMatchObject({ status: 'checked', opened: 1 });
    expect(d.list.items.map((i) => i.key)).toEqual(['engine_run_failed:company']);
    expect(await runChecksJob(d, { kind: 'engine-run-unsaved', companyId: null }, NOW)).toMatchObject({
      status: 'skipped',
    });
  });

  it('skips a good run when a newer good run exists (its own checks count)', async () => {
    const d = deps();
    const newer = await d.engine.latestRun(COMPANY);
    d.engine = {
      ...d.engine,
      latestRun: async () => ({ ...newer!, id: 'run-newer', createdAt: '2026-11-22T05:00:00Z' }),
    };
    expect(await runChecksJob(d, { kind: 'engine-run', runId: RUN, status: 'succeeded' }, NOW)).toEqual({
      status: 'skipped',
      reason: 'a newer good run exists',
    });
    expect(d.list.applied).toEqual([]);
  });

  it('skips a run that is not saved', async () => {
    expect(
      await runChecksJob(deps(), { kind: 'engine-run', runId: 'nope', status: 'succeeded' }, NOW),
    ).toMatchObject({
      status: 'skipped',
    });
  });

  it('after a sync, failed or not: the connection rules open and close their items', async () => {
    let status: 'error' | 'connected' = 'error';
    const d = deps(memoryStore(), {
      syncCompany: async (id) => (id === 'sync-1' ? COMPANY : null),
      connections: async () => [
        {
          source: 'quickbooks',
          status,
          connectedAt: '2026-01-01T00:00:00Z',
          lastGoodSyncAt: '2026-11-20T04:00:00Z',
          lastSyncFailed: status === 'error',
        },
      ],
    });
    await runChecksJob(d, { kind: 'sync', syncRunId: 'sync-1', companyId: null }, NOW);
    expect(d.list.items.map((i) => [i.key, i.status])).toEqual([['connection_broken:quickbooks', 'open']]);
    status = 'connected';
    await runChecksJob(d, { kind: 'sync', syncRunId: null, companyId: COMPANY }, NOW);
    expect(d.list.items.map((i) => [i.key, i.status])).toEqual([
      ['connection_broken:quickbooks', 'resolved'],
    ]);
  });
});

describe('"Refresh now" and the nightly sync reach the checks the same way', () => {
  for (const kind of ['refresh', 'nightly'] as const)
    it(`${kind}: the sync asks for an engine run, whose end runs every check`, async () => {
      // The sync's last step (functions/stripe-data.ts, functions/quickbooks.ts) sends this event.
      const asked = engineRunRequested('stripe', COMPANY, kind);
      expect(asked).toEqual({
        name: ENGINE_RUN_EVENT,
        data: { companyId: COMPANY, trigger: kind, reason: `stripe-${kind}-sync` },
      });
      // The engine run job finishes with the run it saved; the checks follow that run.
      const d = deps();
      const out = await runChecksJob(
        d,
        readFinished({ function_id: ENGINE_RUN_FUNCTION, result: { status: 'succeeded', runId: RUN } }),
        NOW,
      );
      expect(out).toMatchObject({ status: 'checked', opened: 6 });
    });
});
