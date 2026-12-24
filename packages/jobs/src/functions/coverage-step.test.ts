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
    // ADR-0108: both Intuit key pairs; production off unless a test turns it on.
    settings: {
      sandbox: { fake: 'sandbox-oauth', environment: 'sandbox' },
      production: null as null | { fake: string; environment: string },
      connectEnvironment: 'sandbox',
      off: { production: 'real QuickBooks companies are off' } as Record<string, string>,
    },
    syncDepsFor: vi.fn((_db: unknown, _oauth: unknown) => ({ sink: { retireClean: vi.fn() } })),
    // QB-B: the company check; a switch is reported in the run's counts.
    realmCheck: vi.fn(async () => ({ switched: false as boolean, copiesRetired: 0 })),
    finishQb: vi.fn(async (_db: unknown, _input: { counts: Record<string, number> }) => {
      h.order.push('finished');
    }),
    qbConnection: vi.fn(async () => ({ id: 'conn-qb', status: 'connected', environment: 'sandbox' })),
  };
});
const { db, order, refreshDataCoverage, cleanQuickBooks, cleanStripe } = h;

vi.mock('@stratiq/db/connectors', () => ({
  failRunningQuickBooksSyncs: vi.fn(),
  failRunningStripeSyncs: vi.fn(),
  finishQuickBooksSyncRun: (database: unknown, input: { counts: Record<string, number> }) =>
    h.finishQb(database, input),
  finishStripeSyncRun: vi.fn(async () => h.order.push('finished')),
  getQuickBooksConnection: () => h.qbConnection(),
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
  quickBooksEnvironmentOf: (row: { environment: string | null }) =>
    row.environment === 'production' ? 'production' : 'sandbox',
  quickBooksOAuthSettings: () => h.settings,
  quickBooksSyncDeps: (database: unknown, oauth: unknown) => h.syncDepsFor(database, oauth),
}));
vi.mock('../links', () => ({ matchPayoutsToDeposits: vi.fn(async () => ({})) }));
vi.mock('../quickbooks/realm', () => ({ checkQuickBooksRealm: () => h.realmCheck() }));

vi.mock('../quickbooks/sync', async (original) => ({
  ...(await original<typeof QuickBooksSyncModule>()),
  planQuickBooksSync: vi.fn(async () => 'change-feed'),
  readQuickBooksInParts: vi.fn(async () => ({
    done: true,
    plan: 'change-feed',
    counts: {},
    monthsTouched: [],
  })),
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
const { readQuickBooksInParts } = await import('../quickbooks/sync');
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

describe("the QuickBooks sync uses its own connection's Intuit keys (ADR-0108)", () => {
  beforeEach(() => {
    h.syncDepsFor.mockClear();
    h.settings.production = null;
  });

  it('a sandbox connection keeps the development keys', async () => {
    h.settings.production = { fake: 'production-oauth', environment: 'production' };
    await handlerOf(quickBooksSync)({ event: { data: { companyId, kind: 'refresh' } }, step });
    expect(h.syncDepsFor).toHaveBeenCalledWith(db, h.settings.sandbox);
  });

  it('a real company is read with the production keys while they are on', async () => {
    h.settings.production = { fake: 'production-oauth', environment: 'production' };
    h.qbConnection.mockResolvedValueOnce({ id: 'conn-qb', status: 'connected', environment: 'production' });
    await handlerOf(quickBooksSync)({ event: { data: { companyId, kind: 'refresh' } }, step });
    expect(h.syncDepsFor).toHaveBeenCalledWith(db, h.settings.production);
  });

  it('a real company is skipped while production is off: no run starts and Intuit is never called', async () => {
    h.qbConnection.mockResolvedValueOnce({ id: 'conn-qb', status: 'connected', environment: 'production' });
    const out = await handlerOf(quickBooksSync)({ event: { data: { companyId, kind: 'refresh' } }, step });
    expect(out).toEqual({ status: 'skipped', reason: 'real QuickBooks companies are off' });
    expect(h.syncDepsFor).not.toHaveBeenCalled();
    expect(order).not.toContain('start-run');
  });
});

describe('the QuickBooks sync checks which QuickBooks company it reads first (QB-B)', () => {
  beforeEach(() => {
    h.realmCheck.mockClear();
    h.finishQb.mockClear();
  });

  it('checks the company before planning, and a switch shows in the run', async () => {
    h.qbConnection.mockResolvedValueOnce({
      id: 'conn-qb',
      status: 'connected',
      environment: 'sandbox',
      external_account_hash: 'b'.repeat(64),
    } as never);
    h.realmCheck.mockResolvedValueOnce({ switched: true, copiesRetired: 3 });
    await handlerOf(quickBooksSync)({ event: { data: { companyId, kind: 'first_load' } }, step });
    expect(order.indexOf('realm')).toBeGreaterThan(order.indexOf('start-run'));
    expect(order.indexOf('plan')).toBeGreaterThan(order.indexOf('realm'));
    expect(h.finishQb.mock.calls[0]?.[1].counts).toMatchObject({ realm_switched: 1, raw_copies_retired: 3 });
  });

  it('a connection with no fingerprint skips the check', async () => {
    await handlerOf(quickBooksSync)({ event: { data: { companyId, kind: 'refresh' } }, step });
    expect(h.realmCheck).not.toHaveBeenCalled();
    expect(h.finishQb.mock.calls[0]?.[1].counts).not.toHaveProperty('realm_switched');
  });
});

describe('which syncs read the last two months of QuickBooks again (payroll, card payments)', () => {
  it.each([
    [{ kind: 'nightly' }, true],
    [{ kind: 'refresh' }, true],
    [{ kind: 'refresh', cause: 'change' }, false],
  ])('%o: %s', async (request, alwaysRecent) => {
    vi.mocked(readQuickBooksInParts).mockClear();
    h.finishQb.mockClear();
    await handlerOf(quickBooksSync)({ event: { data: { companyId, ...request } }, step });
    expect(vi.mocked(readQuickBooksInParts).mock.calls[0]?.[4]).toEqual({ alwaysRecent });
    // Only the webhook's sync is kept out of the "Refresh now" limit.
    expect(h.finishQb.mock.calls[0]?.[1]).toMatchObject({ startedByChange: !alwaysRecent });
  });
});
