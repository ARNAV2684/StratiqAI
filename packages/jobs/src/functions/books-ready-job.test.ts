// S6.2.4 · The wiring: a good engine run says so, and the email job waits, claims, then writes to each owner.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as RunModule from '../engine/run';

const h = vi.hoisted(() => ({
  steps: [] as string[],
  outcome: { status: 'succeeded', runId: 'run_1', results: 5 } as Record<string, unknown>,
  tables: {} as Record<string, unknown>,
}));
vi.mock('../engine/deps', () => ({ engineRunDeps: () => ({}) }));
vi.mock('../engine/run', async (original) => ({
  ...(await original<typeof RunModule>()),
  runEngineForCompany: async () => h.outcome,
}));
vi.mock('@stratiq/db/connectors', () => ({
  getQuickBooksConnection: async () => ({ status: 'connected', connected_at: '2026-12-23T10:00:00Z' }),
  getStripeConnection: async () => null,
  firstReadSince: async () => '2026-12-23T10:05:00Z',
}));
vi.mock('@stratiq/db/engine-runs', () => ({
  supabaseEngineReadSource: () => ({ latestRun: async () => ({ createdAt: '2026-12-23T10:08:00Z' }) }),
}));
/** A pretend database: each table answers with one saved result, whatever is asked of it. */
vi.mock('../stripe-data/deps', () => ({
  serverDbFromEnv: () => ({
    from: (table: string) => {
      let kind = 'read';
      const q: Record<string, unknown> = {};
      for (const name of ['select', 'eq', 'in', 'is', 'maybeSingle']) q[name] = () => q;
      q.update = () => ((kind = 'write'), q);
      q.then = (done: (v: unknown) => unknown) =>
        Promise.resolve(done({ data: h.tables[`${table}:${kind}`] ?? null, error: null }));
      return q;
    },
  }),
}));

const { engineRun } = await import('./engine');
const { booksReadyEmail, NUMBERS_READY_EVENT } = await import('./books-ready');

const step = {
  run: async (id: string, fn: () => unknown) => (h.steps.push(id), fn()),
  sleep: async (id: string, time: string) => void h.steps.push(`${id} ${time}`),
  sendEvent: async (_id: string, e: { name: string; data: { companyId: string } }) =>
    void h.steps.push(`${e.name} ${e.data.companyId}`),
};
const run = (fn: unknown) =>
  (fn as { fn: (ctx: unknown) => Promise<unknown> }).fn({ event: { data: { companyId: 'co_1' } }, step });

beforeEach(() => {
  h.steps.length = 0;
  h.tables = {
    'onboarding_progress:read': {
      first_sync_status: 'running',
      first_look_at: null,
      quickbooks_status: 'connected',
      stripe_status: 'skipped',
      companies: { deleted_at: null },
    },
    'onboarding_progress:write': [{ company_id: 'co_1' }],
    'companies:read': {
      name: 'Example Robotics',
      memberships: [
        { role: 'owner', profiles: { email: 'sam@example.com' } },
        { role: 'viewer', profiles: { email: 'viewer@example.com' } },
        { role: 'owner', profiles: { email: 'alex@example.com' } },
      ],
    },
  };
});

describe('after an engine run', () => {
  it('says the numbers are ready when the run worked, and nothing when it did not', async () => {
    await run(engineRun);
    expect(h.steps).toEqual(['run-engine', `${NUMBERS_READY_EVENT} co_1`]);
    h.steps.length = 0;
    h.outcome = { status: 'failed', runId: 'run_2', error: 'x' };
    await run(engineRun);
    expect(h.steps).toEqual(['run-engine']);
  });
});

describe('the email job', () => {
  it('waits for an open page first, then writes to each owner in a step of its own', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    expect(await run(booksReadyEmail)).toEqual({ sent: 2 });
    expect(h.steps).toEqual(['let-an-open-page-see-it 2m', 'claim', 'company', 'send-1', 'send-2']);
  });

  it('writes to nobody when the page saw it finish during the wait', async () => {
    h.tables['onboarding_progress:write'] = [];
    expect(await run(booksReadyEmail)).toEqual({ sent: 0 });
    expect(h.steps).toEqual(['let-an-open-page-see-it 2m', 'claim']);
  });
});
