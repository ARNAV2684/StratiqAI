import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as QuickBooksSyncModule from '../quickbooks/sync';
import type * as StripeSyncModule from '../stripe-data/sync';

/**
 * Lesson E82 · Both sync jobs write the `data_coverage` note after the sync run is marked succeeded and
 * before they ask for an engine run, and never when a step fails. The handlers run with a fake `step`
 * that records the order; every outside part is mocked, so nothing reaches the network or a database.
 */

const h = vi.hoisted(() => {
  const order: string[] = [];
  return {
    db: { fake: 'db' },
    order,
    refreshDataCoverage: vi.fn(async (_db: unknown, companyId: string) => {
      order.push(`coverage:${companyId}`);
      return { written: true, coveredFrom: '2026-06-20', dataAsOf: '2026-12-02' };
    }),
    cleanQuickBooks: vi.fn(async () => ({
      written: {},
      problems: [],
      quantityOnlyLines: 0,
      noAccountZeroLines: 0,
      ledgerLines: 0,
      tieOut: { checks: [], gaps: [] },
    })),
    cleanStripe: vi.fn(async () => ({ written: {}, problems: [] })),
  };
});
const { db, order, refreshDataCoverage, cleanQuickBooks, cleanStripe } = h;

vi.mock('@stratiq/db/connectors', () => ({
  failRunningQuickBooksSyncs: vi.fn(),
  failRunningStripeSyncs: vi.fn(),
  finishQuickBooksSyncRun: vi.fn(async () => h.order.push('finished')),
  finishStripeSyncRun: vi.fn(async () => h.order.push('finished')),
  getQuickBooksConnection: vi.fn(async () => ({ id: 'conn-qb', status: 'connected' })),
  getStripeConnection: vi.fn(async () => ({ id: 'conn-stripe', status: 'connected', livemode: false })),
  listConnectedQuickBooksCompanies: vi.fn(async () => []),
  listConnectedStripeCompanies: vi.fn(async () => []),
  markStripeConnection: vi.fn(),
  refreshDataCoverage: h.refreshDataCoverage,
  startQuickBooksSyncRun: vi.fn(async () => 'run-qb'),
  startStripeSyncRun: vi.fn(async () => 'run-stripe'),
}));
vi.mock('../stripe-data/deps', () => ({ serverDbFromEnv: () => h.db, stripeSyncDeps: () => ({}) }));
vi.mock('../quickbooks/deps', () => ({
  quickBooksOAuthConfig: () => ({ fake: 'oauth' }),
  quickBooksSyncDeps: () => ({}),
}));
vi.mock('../links', () => ({ matchPayoutsToDeposits: vi.fn(async () => ({})) }));

vi.mock('../quickbooks/sync', async (original) => ({
  ...(await original<typeof QuickBooksSyncModule>()),
  planQuickBooksSync: vi.fn(async () => 'change-feed'),
  readQuickBooks: vi.fn(async () => ({ plan: 'change-feed', counts: {}, monthsTouched: [] })),
  cleanQuickBooksCompany: () => h.cleanQuickBooks(),
}));
vi.mock('../stripe-data/sync', async (original) => ({
  ...(await original<typeof StripeSyncModule>()),
  planStripeSync: vi.fn(async () => ({ mode: 'catch-up' })),
  catchUpStripe: vi.fn(async () => ({ status: 'ok', eventsRead: 0 })),
  readStripeTestClocks: vi.fn(async () => ({ clocks: 0, counts: {}, inserted: 0 })),
  linkStripePayouts: vi.fn(async () => ({ read: 0 })),
  cleanStripeCompany: () => h.cleanStripe(),
}));

const { quickBooksSync } = await import('./quickbooks');
const { stripeDataSync } = await import('./stripe-data');

/** A fake Inngest `step`: runs each step at once and records its name; events are recorded too. */
const step = {
  run: async (name: string, fn: () => unknown) => {
    const out = await fn();
    order.push(name);
    return out;
  },
  sendEvent: async (name: string) => {
    order.push(`event:${name}`);
  },
};

type Handler = (ctx: { event: { data: unknown }; step: typeof step }) => Promise<unknown>;
// Inngest keeps the handler on the function object; the test calls it directly.
const handlerOf = (fn: unknown) => (fn as { fn: Handler }).fn;

const companyId = 'a6bfe6bd-e58f-49b7-b8b5-2361e08381d3';

beforeEach(() => {
  order.length = 0;
  refreshDataCoverage.mockClear();
});

describe.each([
  ['QuickBooks', quickBooksSync, cleanQuickBooks],
  ['Stripe', stripeDataSync, cleanStripe],
] as const)('the %s sync and the data coverage note', (_name, fn, clean) => {
  it('writes the note for this company after the run is marked done, before the engine run', async () => {
    await handlerOf(fn)({ event: { data: { companyId, kind: 'refresh' } }, step });
    expect(refreshDataCoverage).toHaveBeenCalledTimes(1);
    expect(refreshDataCoverage).toHaveBeenCalledWith(db, companyId);
    const finished = order.indexOf('finish-run');
    const coverage = order.indexOf('data-coverage');
    const engine = order.indexOf('event:queue-engine-run');
    expect(finished).toBeGreaterThanOrEqual(0);
    expect(coverage).toBeGreaterThan(finished);
    expect(engine).toBeGreaterThan(coverage);
  });

  it('a sync that fails part-way never writes the note', async () => {
    clean.mockRejectedValueOnce(new Error('cleaning failed'));
    await expect(handlerOf(fn)({ event: { data: { companyId, kind: 'refresh' } }, step })).rejects.toThrow(
      'cleaning failed',
    );
    expect(refreshDataCoverage).not.toHaveBeenCalled();
    expect(order).not.toContain('event:queue-engine-run');
  });
});
