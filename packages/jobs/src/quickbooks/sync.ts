import {
  cleanQuickBooksRecords,
  createQuickBooksClient,
  createQuickBooksTokenManager,
  isFullRecheckDue,
  QB_FIRST_LOAD_JOB,
  QB_FULL_RECHECK_JOB,
  QB_LIST_ENTITIES,
  QB_REPORTS,
  QB_TRANSACTION_ENTITIES,
  quickBooksTokenStore,
  reportObjectType,
  runQuickBooksChangeFeed,
  runQuickBooksFirstLoad,
  runQuickBooksFullRecheck,
  tieOutQuickBooks,
  type TieOutResult,
  type ActionItemDescriptor,
  type ChangeFeedOptions,
  type Clock,
  type CursorStore,
  type FetchLike,
  type KeyedLock,
  type ProgressEvent,
  type QbCleanBatch,
  type QbCleanProblem,
  type QuickBooksClient,
  type QuickBooksLoadContext,
  type QuickBooksOAuthConfig,
  type RawRecord,
  type RawStore,
  type SecretStore,
  type Sleep,
} from '@stratiq/connectors/quickbooks';
import { inParts, outOfTimeAfterPart, type RunStep } from '../parts';

/**
 * S7 chunk D · One QuickBooks sync for one company, step by step (S7.2, S7.3, S7.4). Read only: the
 * QuickBooks client sends GET requests (and the token refresh, which Intuit requires).
 *
 * The order: read QuickBooks into the raw store (the first load; then, every night, Intuit's change
 * feed, which pulls a changed month's reports again; once a month, the full re-check of every month),
 * then rebuild the cleaned rows. Every step is resumable from its saved cursor.
 */

export type QuickBooksSyncKind = 'first_load' | 'nightly' | 'refresh';

/** Asks for one QuickBooks sync of a company. */
export const QUICKBOOKS_SYNC_EVENT = 'quickbooks/sync.requested';

export interface QuickBooksSyncRequest {
  companyId: string;
  kind: QuickBooksSyncKind;
  /** `change` when Intuit's webhook said something changed: the engine run after it says so (S8.6, chunk E). */
  cause?: 'change';
}

/** The change-feed sync a change notification starts (the same as "Refresh now", marked as a change). */
export function quickBooksSyncAfterChange(companyId: string): {
  name: typeof QUICKBOOKS_SYNC_EVENT;
  data: QuickBooksSyncRequest;
} {
  return { name: QUICKBOOKS_SYNC_EVENT, data: { companyId, kind: 'refresh', cause: 'change' } };
}

/**
 * Every sync but the one Intuit's webhook started also reads the last two months again: payroll and card
 * payments never reach the change feed. The webhook can start a sync every two minutes, so it doesn't.
 */
export const readsRecentMonths = (
  request: Pick<QuickBooksSyncRequest, 'kind' | 'cause'>,
): ChangeFeedOptions => ({ alwaysRecent: request.cause !== 'change' });

export interface QuickBooksSyncSink {
  progress(syncRunId: string, counts: Record<string, number>): Promise<void>;
  /** Writes the cleaned rows; `months` are the ledger months covered in full (replaced as a whole). */
  writeClean(
    companyId: string,
    rows: QbCleanBatch,
    months: string[],
    syncedAt: string,
  ): Promise<Record<string, number>>;
  /** After a token refresh: when the sign-in approval now lapses (ISO). */
  approvalExpires(companyId: string, iso: string): Promise<void>;
  /** The connection is broken (Intuit refused the refresh token): mark it and keep the item. */
  broken(companyId: string, item: ActionItemDescriptor): Promise<void>;
  /** QB-B: another QuickBooks company is connected; mark every cleaned row of the old one deleted. */
  retireClean(companyId: string, atIso: string): Promise<Record<string, number>>;
}

export interface QuickBooksSyncDeps {
  rawStore: RawStore;
  cursorStore: CursorStore;
  secrets: SecretStore;
  sink: QuickBooksSyncSink;
  fetch: FetchLike;
  clock: Clock;
  sleep?: Sleep;
  oauth: QuickBooksOAuthConfig;
  /** Shared by every worker that refreshes this company's tokens (the database lease). */
  lock?: KeyedLock;
  /** Tests: the client to use instead of one built from the stored tokens. */
  clientFor?: (companyId: string) => QuickBooksClient;
}

export interface QuickBooksSyncTarget {
  companyId: string;
  syncRunId: string;
}

/** The first load's saved steps (first-load.ts): the month window, then lists, transactions and reports. */
export const QB_FIRST_LOAD_STEPS: readonly string[] = [
  'window',
  ...QB_LIST_ENTITIES,
  ...QB_TRANSACTION_ENTITIES,
  ...QB_REPORTS.map(reportObjectType),
];

function clientFor(deps: QuickBooksSyncDeps, companyId: string): QuickBooksClient {
  if (deps.clientFor) return deps.clientFor(companyId);
  const manager = createQuickBooksTokenManager({
    companyId,
    config: deps.oauth,
    tokens: quickBooksTokenStore(deps.secrets),
    fetch: deps.fetch,
    clock: deps.clock,
    lock: deps.lock,
    onRefreshed: (expiry) =>
      deps.sink.approvalExpires(companyId, new Date(expiry.refreshTokenExpiresAt * 1000).toISOString()),
    onBroken: (item) => deps.sink.broken(companyId, item),
  });
  return createQuickBooksClient({
    getAccess: () => manager.getAccess(),
    forceRefresh: () => manager.forceRefresh(),
    environment: deps.oauth.environment,
    fetch: deps.fetch,
    clock: deps.clock,
    sleep: deps.sleep,
  });
}

function loadContext(
  deps: QuickBooksSyncDeps,
  target: QuickBooksSyncTarget,
  counts: Record<string, number>,
): QuickBooksLoadContext {
  return {
    companyId: target.companyId,
    client: clientFor(deps, target.companyId),
    rawStore: deps.rawStore,
    cursorStore: deps.cursorStore,
    syncRunId: target.syncRunId,
    clock: deps.clock,
    outOfTime: outOfTimeAfterPart(deps.clock),
    onProgress: async (event: ProgressEvent) => {
      if (event.status === 'progress' || event.status === 'done') {
        counts[event.step] = event.count;
        await deps.sink.progress(target.syncRunId, { ...counts });
      }
    },
  };
}

// ----- 1. what to do ------------------------------------------------------------------------------

export type QuickBooksSyncPlan = 'first-load' | 'full-recheck' | 'change-feed';

export async function planQuickBooksSync(
  deps: QuickBooksSyncDeps,
  companyId: string,
): Promise<QuickBooksSyncPlan> {
  for (const step of QB_FIRST_LOAD_STEPS) {
    const saved = await deps.cursorStore.get({
      companyId,
      source: 'quickbooks',
      job: QB_FIRST_LOAD_JOB,
      step,
    });
    if (!saved?.done) return 'first-load';
  }
  // Once a month, every month is pulled again (S7.3.4): it catches anything the feed missed. A first
  // load counts as that month's full read (lesson E32).
  const recheck = await deps.cursorStore.get({
    companyId,
    source: 'quickbooks',
    job: QB_FULL_RECHECK_JOB,
    step: 'months',
  });
  const window = await deps.cursorStore.get({
    companyId,
    source: 'quickbooks',
    job: QB_FIRST_LOAD_JOB,
    step: 'window',
  });
  const last = recheck?.done ? (recheck.meta?.startedAt ?? recheck.updatedAt) : (window?.updatedAt ?? null);
  return isFullRecheckDue(last, deps.clock.now()) ? 'full-recheck' : 'change-feed';
}

// ----- 2. read QuickBooks into the raw store --------------------------------------------------------

export interface QuickBooksRead {
  /** False when this part's time was up: the next part goes on from the saved cursor. */
  done: boolean;
  plan: QuickBooksSyncPlan;
  counts: Record<string, number>;
  monthsTouched: string[];
}

/** Reads QuickBooks in as many job steps as it takes, each well under the host's limit. */
export function readQuickBooksInParts(
  run: RunStep,
  deps: QuickBooksSyncDeps,
  target: QuickBooksSyncTarget,
  plan: QuickBooksSyncPlan,
  options: ChangeFeedOptions = {},
): Promise<QuickBooksRead> {
  return inParts<QuickBooksRead>(run, `read-${plan}`, (previous) =>
    // A change feed that turned into a full re-check goes on as one.
    readQuickBooks(deps, target, previous?.plan ?? plan, previous?.counts, options),
  );
}

/** One part of the read. `soFar` is what the parts before it counted. */
export async function readQuickBooks(
  deps: QuickBooksSyncDeps,
  target: QuickBooksSyncTarget,
  plan: QuickBooksSyncPlan,
  soFar: Record<string, number> = {},
  options: ChangeFeedOptions = {},
): Promise<QuickBooksRead> {
  const counts: Record<string, number> = { ...soFar };
  const ctx = loadContext(deps, target, counts);
  // Every read is one of Intuit's metered "CorePlus" calls (500,000 a month on the free Builder tier),
  // so each sync saves how many it made (ADR-0108). Retries count: Intuit counts each attempt.
  const calls = () => ({ intuit_calls: (soFar.intuit_calls ?? 0) + ctx.client.requestCount });
  if (plan === 'first-load') {
    const result = await runQuickBooksFirstLoad(ctx);
    return {
      done: result.done,
      plan,
      counts: { ...counts, ...result.counts, ...calls() },
      monthsTouched: result.months,
    };
  }
  if (plan === 'full-recheck') {
    const result = await runQuickBooksFullRecheck(ctx);
    return {
      done: result.done,
      plan,
      counts: { ...counts, months: result.months.length, ...calls() },
      monthsTouched: result.months,
    };
  }
  const feed = await runQuickBooksChangeFeed(ctx, options);
  if (feed.status === 'needs-full-recheck') {
    // A gap over Intuit's 30 days, or a cut-off feed: every month is pulled again now.
    const result = await runQuickBooksFullRecheck(ctx);
    return {
      done: result.done,
      plan: 'full-recheck',
      counts: { ...counts, months: result.months.length, ...calls() },
      monthsTouched: result.months,
    };
  }
  const changed = Object.values(feed.changed).reduce((n, ids) => n + ids.length, 0);
  const deleted = Object.values(feed.deleted).reduce((n, ids) => n + ids.length, 0);
  return {
    done: true,
    plan,
    counts: { changed, deleted, months: feed.monthsRepulled.length, ...calls() },
    monthsTouched: feed.monthsRepulled,
  };
}

// ----- 3. raw → cleaned -----------------------------------------------------------------------------

const CLEANED_TYPES = ['Account', 'Customer', 'Vendor', ...QB_REPORTS.map(reportObjectType)];

/** "YYYY-MM" from a report's source ID (`Accrual:2025-09`). */
const monthOfReport = (sourceId: string): string => sourceId.slice(sourceId.lastIndexOf(':') + 1);

/**
 * Rebuild the company's cleaned QuickBooks rows from the newest raw copies and write them. Every ledger
 * month read is written in full, so a re-pulled month replaces its lines (ADR-0073).
 */
export async function cleanQuickBooksCompany(
  deps: QuickBooksSyncDeps,
  target: QuickBooksSyncTarget,
): Promise<{
  written: Record<string, number>;
  problems: QbCleanProblem[];
  quantityOnlyLines: number;
  /** Zero-amount lines with no account (QuickBooks' "Not Specified"), left out. */
  noAccountZeroLines: number;
  /** The ledger lines QuickBooks holds now (not marked deleted), for the Connections page. */
  ledgerLines: number;
  tieOut: Pick<TieOutResult, 'checks' | 'gaps' | 'skipped'>;
}> {
  const records: RawRecord[] = [];
  for (const objectType of CLEANED_TYPES)
    records.push(
      ...(await deps.rawStore.listLatest({ companyId: target.companyId, source: 'quickbooks', objectType })),
    );
  const { rows, problems, quantityOnlyLines, noAccountZeroLines } = cleanQuickBooksRecords(records, {
    companyId: target.companyId,
  });
  const months = records
    .filter((r) => r.objectType === reportObjectType('GeneralLedger'))
    .map((r) => monthOfReport(r.sourceId))
    .sort();
  const written = await deps.sink.writeClean(
    target.companyId,
    rows,
    months,
    new Date(deps.clock.now()).toISOString(),
  );
  // S7.5: the cleaned ledger against QuickBooks' own reports, every month. A gap changes no number.
  const tieOut = tieOutQuickBooks(rows);
  const ledgerLines = rows.qb_ledger_lines.filter((l) => l.deleted_at === null).length;
  return { written, problems, quantityOnlyLines, noAccountZeroLines, ledgerLines, tieOut };
}
