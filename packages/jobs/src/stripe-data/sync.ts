import {
  CATCH_UP_JOB,
  cleanStripeRecords,
  createStripeDataClient,
  EVENTS_STEP,
  FIRST_LOAD_JOB,
  isStripeFirstLoadComplete,
  loadStripeCredentials,
  runStripeCatchUp,
  runStripeFirstLoad,
  runStripeTestClockPass,
  STRIPE_OBJECTS,
  type Clock,
  type CursorStore,
  type EventLedger,
  type FetchLike,
  type ProgressEvent,
  type RawRecord,
  type RawStore,
  type SecretStore,
  type Sleep,
  type StripeCleanBatch,
  type StripeCleanProblem,
  type StripeDataClient,
  type StripeAppAccess,
  type StripeObjectSpec,
} from '@stratiq/connectors/stripe-data';
import { inParts, outOfTimeAfterPart, type RunStep } from '../parts';

/**
 * S6 chunk D · One Stripe data sync for one company, step by step (S6.2, S6.3, S6.4).
 *
 * The order: read Stripe into the raw store first (the 24-month first load, or the catch-up from
 * Stripe's events), then link payouts to their balance transactions, then rebuild the cleaned rows
 * from the raw store. Every step is resumable: the first load saves a cursor per object type, the
 * catch-up saves its position, and cleaning only reads.
 *
 * Read only. The Stripe client sends GET requests and refuses live keys (ADR-0072). Nothing here
 * writes to Stripe.
 *
 * These functions take their stores as arguments, so the tests run them on in-memory stores and a
 * fake Stripe, and the Inngest function (`functions/stripe-data.ts`) runs each one as its own step.
 */

export type StripeSyncKind = 'first_load' | 'nightly' | 'refresh';

/** What the sync writes to, apart from the library's stores: the `sync_runs` row and the cleaned tables. */
export interface StripeSyncSink {
  /** Running counts per object type, for the "reading your books" screen and the admin console. */
  progress(syncRunId: string, counts: Record<string, number>): Promise<void>;
  writeClean(rows: StripeCleanBatch, syncedAt: string): Promise<Record<string, number>>;
}

export interface StripeSyncDeps {
  rawStore: RawStore;
  cursorStore: CursorStore;
  eventLedger: EventLedger;
  secrets: SecretStore;
  sink: StripeSyncSink;
  fetch: FetchLike;
  clock: Clock;
  sleep?: Sleep;
  /** The platform key, from the server's environment. Only one-click connections need it. */
  platformKey?: string;
  /** Stripe App connections (ADR-0103): the key that refreshes their access tokens. */
  app?: StripeAppAccess;
  /** Tests point the client at a fake Stripe. */
  stripeBaseUrl?: string;
}

export interface StripeSyncTarget {
  companyId: string;
  syncRunId: string;
  /** The connection's mode. The practice sandbox is test mode: false. */
  livemode: boolean;
}

export class StripeNotConnectedError extends Error {
  constructor() {
    super('This company has no Stripe connection to read from.');
    this.name = 'StripeNotConnectedError';
  }
}

async function clientFor(deps: StripeSyncDeps, companyId: string): Promise<StripeDataClient> {
  const credentials = await loadStripeCredentials({
    companyId,
    secrets: deps.secrets,
    platformKey: deps.platformKey,
    app: deps.app,
  });
  if (!credentials) throw new StripeNotConnectedError();
  return createStripeDataClient({
    credentials,
    fetch: deps.fetch,
    clock: deps.clock,
    sleep: deps.sleep,
    baseUrl: deps.stripeBaseUrl,
  });
}

// ----- 1. what to do ------------------------------------------------------------------------------

export type StripeSyncPlan = { mode: 'first-load'; steps: StripeObjectSpec['type'][] } | { mode: 'catch-up' };

/** A company whose first load isn't finished continues it; otherwise it catches up from events. */
export async function planStripeSync(deps: StripeSyncDeps, companyId: string): Promise<StripeSyncPlan> {
  if (await isStripeFirstLoadComplete(deps.cursorStore, companyId)) return { mode: 'catch-up' };
  return { mode: 'first-load', steps: STRIPE_OBJECTS.map((o) => o.type) };
}

// ----- 2a. the first load, one object type at a time ------------------------------------------------

export interface StripeObjectsRead {
  /** False when this part's time was up: the next part goes on from the saved cursor. */
  done: boolean;
  type: string;
  count: number;
  inserted: number;
}

/** Reads one object type in as many job steps as it takes, each well under the host's limit. */
export function loadStripeObjectTypeInParts(
  run: RunStep,
  deps: StripeSyncDeps,
  target: StripeSyncTarget,
  type: StripeObjectSpec['type'],
  counts: Record<string, number>,
): Promise<StripeObjectsRead> {
  return inParts<StripeObjectsRead>(run, `load-${type}`, async (previous) => {
    const read = await loadStripeObjectType(deps, target, type, counts);
    return { ...read, inserted: read.inserted + (previous?.inserted ?? 0) };
  });
}

/** Read one object type of the first load (customers, invoices …). Resumes from its saved cursor. */
export async function loadStripeObjectType(
  deps: StripeSyncDeps,
  target: StripeSyncTarget,
  type: StripeObjectSpec['type'],
  counts: Record<string, number>,
): Promise<StripeObjectsRead> {
  const spec = STRIPE_OBJECTS.find((o) => o.type === type);
  if (!spec) throw new Error(`Unknown Stripe object type ${type}`);
  const client = await clientFor(deps, target.companyId);
  const onProgress = async (event: ProgressEvent) => {
    if (event.status === 'progress' || event.status === 'done')
      await deps.sink.progress(target.syncRunId, { ...counts, [event.step]: event.count });
  };
  const result = await runStripeFirstLoad({
    companyId: target.companyId,
    client,
    rawStore: deps.rawStore,
    cursorStore: deps.cursorStore,
    syncRunId: target.syncRunId,
    clock: deps.clock,
    outOfTime: outOfTimeAfterPart(deps.clock),
    onProgress,
    objects: [spec],
  });
  return { done: result.done, type, count: result.counts[type] ?? 0, inserted: result.inserted };
}

// ----- 2b. the catch-up ---------------------------------------------------------------------------

export type StripeCatchUpOutcome =
  | { status: 'ok'; eventsRead: number; applied: number; changed: Record<string, string[]> }
  /** Stripe keeps events 30 days. Older than that: the first load runs again. */
  | { status: 'reloading' }
  | { status: 'deauthorized' };

export async function catchUpStripe(
  deps: StripeSyncDeps,
  target: StripeSyncTarget,
): Promise<StripeCatchUpOutcome> {
  const client = await clientFor(deps, target.companyId);
  const result = await runStripeCatchUp({
    companyId: target.companyId,
    client,
    rawStore: deps.rawStore,
    cursorStore: deps.cursorStore,
    eventLedger: deps.eventLedger,
    syncRunId: target.syncRunId,
    clock: deps.clock,
  });
  if (result.deauthorized) return { status: 'deauthorized' };
  if (result.status === 'needs-full-reload') {
    // Forget the first load and the catch-up position; the next run reads everything again.
    await deps.cursorStore.clearJob({ companyId: target.companyId, source: 'stripe', job: FIRST_LOAD_JOB });
    await deps.cursorStore.clearJob({ companyId: target.companyId, source: 'stripe', job: CATCH_UP_JOB });
    return { status: 'reloading' };
  }
  return { status: 'ok', eventsRead: result.eventsRead, applied: result.applied, changed: result.changed };
}

// ----- 2c. test clocks (sandboxes only) -------------------------------------------------------------

/**
 * Read what lives on Stripe test clocks: simulated history that Stripe leaves out of its plain lists
 * (see `test-clocks.ts` in the connectors). Runs after the first load or the catch-up, on every sync.
 * Test mode only: a live connection has no test clocks, so it is skipped.
 */
export async function readStripeTestClocks(
  deps: StripeSyncDeps,
  target: StripeSyncTarget,
): Promise<{ clocks: number; counts: Record<string, number>; inserted: number }> {
  if (target.livemode) return { clocks: 0, counts: {}, inserted: 0 };
  const client = await clientFor(deps, target.companyId);
  return runStripeTestClockPass({
    companyId: target.companyId,
    client,
    rawStore: deps.rawStore,
    syncRunId: target.syncRunId,
    clock: deps.clock,
  });
}

// ----- 3. payouts → balance transactions -----------------------------------------------------------

/** Raw-only type: the list of balance transaction IDs Stripe returns for one payout. */
export const PAYOUT_TRANSACTIONS_TYPE = 'payout_balance_transactions';
/** A payout whose status is one of these can still change what it pays out; read it again. */
const PAYOUT_STILL_MOVING = new Set(['pending', 'in_transit']);

/**
 * Stripe doesn't put the payout on a balance transaction; listing a payout's transactions
 * (`GET /v1/balance_transactions?payout=po_…`) says which ones it paid out. The answer is stored as a
 * raw record per payout, read once for a paid or failed payout and again while it is still moving.
 */
export async function linkStripePayouts(
  deps: StripeSyncDeps,
  target: StripeSyncTarget,
): Promise<{ payouts: number; read: number }> {
  const payouts = await deps.rawStore.listLatest({
    companyId: target.companyId,
    source: 'stripe',
    objectType: 'payout',
  });
  if (payouts.length === 0) return { payouts: 0, read: 0 };
  const stored = new Map(
    (
      await deps.rawStore.listLatest({
        companyId: target.companyId,
        source: 'stripe',
        objectType: PAYOUT_TRANSACTIONS_TYPE,
      })
    ).map((r) => [r.sourceId, r]),
  );
  const client = await clientFor(deps, target.companyId);
  const now = new Date(deps.clock.now()).toISOString();
  let read = 0;
  for (const payout of payouts) {
    const status = (payout.payload as { status?: string }).status ?? '';
    if (stored.has(payout.sourceId) && !PAYOUT_STILL_MOVING.has(status)) continue;
    const ids: string[] = [];
    let after: string | null = null;
    for (;;) {
      const page = await client.listPage('balance_transactions', { payout: payout.sourceId }, after);
      for (const bt of page.data) if (typeof bt.id === 'string') ids.push(bt.id);
      if (!page.hasMore || !page.lastId) break;
      after = page.lastId;
    }
    await deps.rawStore.put({
      companyId: target.companyId,
      source: 'stripe',
      objectType: PAYOUT_TRANSACTIONS_TYPE,
      sourceId: payout.sourceId,
      payload: { payout: payout.sourceId, balance_transactions: ids.sort() },
      syncRunId: target.syncRunId,
      receivedAt: now,
      sourceTimestamp: Math.floor(deps.clock.now() / 1000),
    });
    read += 1;
  }
  return { payouts: payouts.length, read };
}

// ----- 4. raw → cleaned ---------------------------------------------------------------------------

const CLEANED_TYPES = [
  'customer',
  'product',
  'price',
  'subscription',
  'invoice',
  'charge',
  'refund',
  'payout',
  'balance_transaction',
] as const;

/** A deletion copy can be a stub; then the cleaner needs the object's history for its last full content. */
const isDeletionStub = (r: RawRecord): boolean =>
  r.deleted && typeof r.payload === 'object' && r.payload !== null && Object.keys(r.payload).length <= 3;

/**
 * Rebuild the company's cleaned Stripe rows from the raw store and write them. Reads the newest copy
 * of every object (and the history only of objects deleted with a stub). Objects that can't be
 * cleaned are reported, and their raw copies stay.
 */
export async function cleanStripeCompany(
  deps: StripeSyncDeps,
  target: StripeSyncTarget,
): Promise<{ written: Record<string, number>; problems: StripeCleanProblem[] }> {
  const latest = (objectType: string) =>
    deps.rawStore.listLatest({ companyId: target.companyId, source: 'stripe', objectType });

  const prices = new Map<string, Record<string, unknown>>();
  for (const r of await latest('price'))
    if (typeof r.payload === 'object' && r.payload !== null)
      prices.set(r.sourceId, r.payload as Record<string, unknown>);

  const payoutOf = new Map<string, string>();
  for (const r of await latest(PAYOUT_TRANSACTIONS_TYPE))
    for (const bt of (r.payload as { balance_transactions?: string[] }).balance_transactions ?? [])
      payoutOf.set(bt, r.sourceId);

  const histories: RawRecord[][] = [];
  for (const type of CLEANED_TYPES)
    for (const r of await latest(type))
      histories.push(isDeletionStub(r) ? await deps.rawStore.history(r) : [r]);

  const { rows, problems } = cleanStripeRecords(histories, {
    companyId: target.companyId,
    livemode: target.livemode,
    prices,
    payoutOfBalanceTransaction: payoutOf,
    extraInvoiceLines: await latest('invoice_line'),
  });
  const written = await deps.sink.writeClean(rows, new Date(deps.clock.now()).toISOString());
  return { written, problems };
}

/** The catch-up's position, for the screens: when Stripe was last read up to (seconds), or null. */
export async function stripeEventsPosition(deps: StripeSyncDeps, companyId: string): Promise<number | null> {
  const saved = await deps.cursorStore.get({
    companyId,
    source: 'stripe',
    job: CATCH_UP_JOB,
    step: EVENTS_STEP,
  });
  return saved?.cursor ? Number(saved.cursor) : null;
}
