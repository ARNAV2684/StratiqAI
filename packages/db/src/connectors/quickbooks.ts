import { randomUUID } from 'node:crypto';
import {
  QB_CLEAN_TABLES,
  type BankLineForLink,
  type KeyedLock,
  type PayoutForLink,
  type PayoutLink,
  type QbCleanBatch,
  type QuickBooksConnectionRecord,
} from '@stratiq/connectors/quickbooks';
import { DbError, unwrap, unwrapOne } from '../queries/accounts';
import type { Db, Row } from '../types';

/**
 * S7 chunk C · The QuickBooks connection, the token-refresh lock and the cleaned ledger in the
 * database. Server key only. Nothing here holds a secret: the `connections` row keeps the secret's
 * name, a fingerprint of the realm ID and when the approval lapses (ADR-0071).
 */

// ----- the lock (stabilization ST5) ----------------------------------------------------------------

/**
 * A lease in `connector_locks`, so one worker at a time refreshes a company's QuickBooks tokens. The
 * same interface as the library's `InMemoryLock`. A lease expires after `ttlSeconds`, so a worker that
 * dies never blocks the company for long.
 */
export class SupabaseKeyedLock implements KeyedLock {
  constructor(
    private readonly db: Db,
    private readonly options: { ttlSeconds?: number; waitMs?: number; pollMs?: number } = {},
  ) {}

  async withLock<T>(key: string, job: () => Promise<T>): Promise<T> {
    const holder = randomUUID();
    const ttl = this.options.ttlSeconds ?? 120;
    const deadline = Date.now() + (this.options.waitMs ?? 60_000);
    const poll = this.options.pollMs ?? 250;
    for (;;) {
      const { data, error } = await this.db.rpc('connector_lock_acquire', {
        p_key: key,
        p_holder: holder,
        p_ttl_seconds: ttl,
      });
      if (error) throw new DbError('lock.acquire', error.code, 'could not take the lock');
      if (data === true) break;
      if (Date.now() > deadline) throw new DbError('lock.acquire', 'timeout', `waited too long for ${key}`);
      await new Promise((resolve) => setTimeout(resolve, poll));
    }
    try {
      return await job();
    } finally {
      await this.db.rpc('connector_lock_release', { p_key: key, p_holder: holder });
    }
  }
}

// ----- the connection row --------------------------------------------------------------------------

const STATUS: Record<QuickBooksConnectionRecord['status'], string> = {
  connected: 'connected',
  disconnected: 'disconnected',
  broken: 'error',
};

/** Create or replace the company's QuickBooks connection row from what the library returned. */
export async function saveQuickBooksConnectionRow(
  db: Db,
  record: QuickBooksConnectionRecord,
): Promise<Row<'connections'>> {
  return unwrapOne(
    'quickbooks.saveConnection',
    await db
      .from('connections')
      .upsert(
        {
          company_id: record.companyId,
          source: 'quickbooks',
          status: STATUS[record.status],
          method: 'oauth',
          scopes: record.scopes,
          token_ref: record.tokenRef,
          external_account_hash: record.externalAccountHash,
          external_account_id: null,
          environment: record.environment === 'production' ? 'production' : 'sandbox',
          refresh_token_expires_at: record.refreshTokenExpiresAt,
          livemode: record.environment === 'production',
          connected_by: record.connectedBy || null,
          connected_at: record.connectedAt,
          disconnected_at: record.disconnectedAt,
        },
        { onConflict: 'company_id,source' },
      )
      .select('*')
      .single(),
  );
}

export async function getQuickBooksConnection(db: Db, companyId: string): Promise<Row<'connections'> | null> {
  return unwrap(
    'quickbooks.getConnection',
    await db
      .from('connections')
      .select('*')
      .eq('company_id', companyId)
      .eq('source', 'quickbooks')
      .maybeSingle(),
  );
}

/** The companies connected to one QuickBooks company (realm), for an incoming notification. */
export async function findQuickBooksConnectionsByRealmHash(
  db: Db,
  realmHash: string,
): Promise<Row<'connections'>[]> {
  return (
    unwrap(
      'quickbooks.findByRealm',
      await db
        .from('connections')
        .select('*')
        .eq('source', 'quickbooks')
        .eq('external_account_hash', realmHash)
        .neq('status', 'disconnected'),
    ) ?? []
  );
}

// ----- the cleaned rows (S7.4) ---------------------------------------------------------------------

const CHUNK = 500;

/**
 * Write the cleaned QuickBooks rows, keyed by (`company_id`, `id`). A month of the General Ledger is
 * replaced as a whole (ADR-0073): a line that was in a written month before and isn't now gets
 * `deleted_at`. Nothing is erased. `months` are the ledger months this batch covers in full.
 */
export async function writeQuickBooksCleanRows(
  db: Db,
  input: { companyId: string; rows: QbCleanBatch; months: readonly string[]; syncedAt: string },
): Promise<Record<string, number>> {
  const written: Record<string, number> = {};
  for (const table of QB_CLEAN_TABLES) {
    const list = input.rows[table];
    written[table] = list.length;
    for (let i = 0; i < list.length; i += CHUNK) {
      const chunk = list.slice(i, i + CHUNK).map((row) => ({ ...row, synced_at: input.syncedAt }));
      unwrap(
        `quickbooks.write.${table}`,
        // The cleaned row types are exactly the canonical shape, which these tables hold.
        await db.from(table).upsert(chunk as never, { onConflict: 'company_id,id' }),
      );
    }
  }
  // Lines gone from a re-pulled month: marked, never erased.
  const kept = new Set(input.rows.qb_ledger_lines.map((l) => l.id));
  let marked = 0;
  for (const month of input.months) {
    const [y, m] = month.split('-').map(Number) as [number, number];
    const start = `${month}-01`;
    const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    const existing =
      unwrap(
        'quickbooks.monthLines',
        await db
          .from('qb_ledger_lines')
          .select('id')
          .eq('company_id', input.companyId)
          .gte('txn_date', start)
          .lt('txn_date', end)
          .is('deleted_at', null),
      ) ?? [];
    const gone = existing.map((r) => r.id).filter((id) => !kept.has(id));
    for (let i = 0; i < gone.length; i += CHUNK) {
      unwrap(
        'quickbooks.markGone',
        await db
          .from('qb_ledger_lines')
          .update({ deleted_at: input.syncedAt, synced_at: input.syncedAt })
          .eq('company_id', input.companyId)
          .in('id', gone.slice(i, i + CHUNK)),
      );
      marked += Math.min(CHUNK, gone.length - i);
    }
  }
  written.ledger_lines_marked_deleted = marked;
  return written;
}

/**
 * QB-B · The company now reads a different QuickBooks company (realm): every cleaned QuickBooks row it
 * holds came from the old one, so each is marked deleted (never erased). The first load of the new
 * company writes its own rows back with `deleted_at` empty; a row it shares an ID with is replaced.
 */
export async function retireQuickBooksCleanRows(
  db: Db,
  input: { companyId: string; atIso: string },
): Promise<Record<string, number>> {
  const marked: Record<string, number> = {};
  for (const table of QB_CLEAN_TABLES) {
    const rows = unwrap(
      `quickbooks.retire.${table}`,
      await db
        .from(table)
        .update({ deleted_at: input.atIso, synced_at: input.atIso })
        .eq('company_id', input.companyId)
        // `counterparties` holds Stripe's customers too; only QuickBooks rows are retired.
        .eq('source', 'quickbooks')
        .is('deleted_at', null)
        .select('id'),
    );
    marked[table] = (rows ?? []).length;
  }
  return marked;
}

// ----- for the jobs and routes (S7 chunk D) -------------------------------------------------------

export type QuickBooksSyncKind = 'first_load' | 'nightly' | 'refresh';

export async function startQuickBooksSyncRun(
  db: Db,
  input: { companyId: string; connectionId: string | null; kind: QuickBooksSyncKind; startedAt: string },
): Promise<string> {
  const row = unwrapOne(
    'quickbooks.startSync',
    await db
      .from('sync_runs')
      .insert({
        company_id: input.companyId,
        connection_id: input.connectionId,
        source: 'quickbooks',
        kind: input.kind,
        status: 'running',
        started_at: input.startedAt,
      })
      .select('id')
      .single(),
  );
  return row.id;
}

/** In a run's `counts`: Intuit's webhook started it, so it isn't one of the company's "Refresh now" presses. */
const STARTED_BY_CHANGE = 'started_by_change';

/** Close a sync run; `counts` holds numbers of rows, never amounts; `error` is words, never a token. */
export async function finishQuickBooksSyncRun(
  db: Db,
  input: {
    syncRunId: string;
    companyId: string;
    status: 'succeeded' | 'failed';
    finishedAt: string;
    counts: Record<string, number>;
    startedByChange?: boolean;
    error?: string;
  },
): Promise<void> {
  unwrap(
    'quickbooks.finishSync',
    await db
      .from('sync_runs')
      .update({
        status: input.status,
        finished_at: input.finishedAt,
        counts: input.startedByChange ? { ...input.counts, [STARTED_BY_CHANGE]: 1 } : input.counts,
        error: input.error ? input.error.slice(0, 2000) : null,
      })
      .eq('id', input.syncRunId),
  );
  if (input.status === 'succeeded')
    unwrap(
      'quickbooks.lastSynced',
      await db
        .from('connections')
        .update({ last_synced_at: input.finishedAt })
        .eq('company_id', input.companyId)
        .eq('source', 'quickbooks'),
    );
}

export async function failRunningQuickBooksSyncs(
  db: Db,
  input: { companyId: string; finishedAt: string; error: string },
): Promise<void> {
  unwrap(
    'quickbooks.failRunning',
    await db
      .from('sync_runs')
      .update({ status: 'failed', finished_at: input.finishedAt, error: input.error.slice(0, 2000) })
      .eq('company_id', input.companyId)
      .eq('source', 'quickbooks')
      .eq('status', 'running'),
  );
}

/** After a token refresh: when the sign-in approval now lapses (the 14-day warning reads it). */
export async function setQuickBooksApprovalExpiry(db: Db, companyId: string, iso: string): Promise<void> {
  unwrap(
    'quickbooks.approvalExpiry',
    await db
      .from('connections')
      .update({ refresh_token_expires_at: iso })
      .eq('company_id', companyId)
      .eq('source', 'quickbooks'),
  );
}

export async function markQuickBooksConnection(
  db: Db,
  companyId: string,
  change: { status: 'connected' | 'disconnected' | 'error'; atIso: string },
): Promise<void> {
  unwrap(
    'quickbooks.markConnection',
    await db
      .from('connections')
      .update(
        change.status === 'disconnected'
          ? { status: change.status, disconnected_at: change.atIso }
          : { status: change.status },
      )
      .eq('company_id', companyId)
      .eq('source', 'quickbooks'),
  );
}

export interface ConnectedQuickBooksCompany {
  companyId: string;
  connectionId: string;
  timezone: string;
  /** The client's own status: a paused or closed one isn't read overnight. */
  status: string | null;
}

/** Every company with a working QuickBooks connection, with its timezone (for the nightly run). */
export async function listConnectedQuickBooksCompanies(db: Db): Promise<ConnectedQuickBooksCompany[]> {
  const rows = unwrap(
    'quickbooks.listConnected',
    await db
      .from('connections')
      .select('id, company_id, companies(timezone, status)')
      .eq('source', 'quickbooks')
      .eq('status', 'connected'),
  );
  return (rows ?? []).map((r) => ({
    companyId: r.company_id,
    connectionId: r.id,
    timezone: r.companies?.timezone ?? 'UTC',
    status: r.companies?.status ?? null,
  }));
}

export async function updateQuickBooksSyncProgress(
  db: Db,
  syncRunId: string,
  counts: Record<string, number>,
): Promise<void> {
  unwrap('quickbooks.progress', await db.from('sync_runs').update({ counts }).eq('id', syncRunId));
}

/**
 * When this company's "Refresh now" QuickBooks syncs started in the last day, and whether one runs now. A
 * finished sync that Intuit's webhook started doesn't count: it skips the two months "Refresh now" reads again.
 */
export async function recentQuickBooksSyncs(
  db: Db,
  companyId: string,
  sinceIso: string,
): Promise<{ refreshesMs: number[]; running: boolean }> {
  const rows = unwrap(
    'quickbooks.recentSyncs',
    await db
      .from('sync_runs')
      .select('kind, status, started_at, counts')
      .eq('company_id', companyId)
      .eq('source', 'quickbooks')
      .or(`status.eq.running,started_at.gte.${sinceIso}`),
  );
  const list = rows ?? [];
  return {
    refreshesMs: list
      .filter((r) => r.kind === 'refresh' && !startedByChange(r.counts))
      .map((r) => Date.parse(r.started_at)),
    running: list.some((r) => r.status === 'running'),
  };
}

const startedByChange = (counts: unknown) =>
  typeof counts === 'object' && counts !== null && STARTED_BY_CHANGE in counts;

/** The company's most recent QuickBooks sync, or null (S7.6.1, the Connections page). */
export async function latestQuickBooksSyncRun(db: Db, companyId: string): Promise<Row<'sync_runs'> | null> {
  return unwrap(
    'quickbooks.latestSync',
    await db
      .from('sync_runs')
      .select('*')
      .eq('company_id', companyId)
      .eq('source', 'quickbooks')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
}

// ----- S7.4.5 · Stripe payouts and the bank deposits they became -----------------------------------

const PAGE = 1000;

/** Every row of a query, a page at a time (Supabase returns at most 1,000 per request). */
async function allRows<T>(
  label: string,
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = unwrap(label, (await page(from, from + PAGE - 1)) as never) as T[] | null;
    out.push(...(rows ?? []));
    if (!rows || rows.length < PAGE) return out;
  }
}

/** The company's Stripe payouts and the lines on its QuickBooks bank accounts, for the matcher. */
export async function readPayoutLinkInputs(
  db: Db,
  companyId: string,
): Promise<{ payouts: PayoutForLink[]; bankLines: BankLineForLink[] }> {
  const payouts = await allRows('links.payouts', (from, to) =>
    db
      .from('stripe_payouts')
      .select('id, amount_cents, arrival_date, currency, status, deleted_at')
      .eq('company_id', companyId)
      .order('id')
      .range(from, to),
  );
  const banks = await allRows('links.banks', (from, to) =>
    db
      .from('qb_accounts')
      .select('id')
      .eq('company_id', companyId)
      .eq('is_bank', true)
      .order('id')
      .range(from, to),
  );
  const bankIds = banks.map((b) => b.id);
  const lines =
    bankIds.length === 0
      ? []
      : await allRows('links.bankLines', (from, to) =>
          db
            .from('qb_ledger_lines')
            .select('txn_id, txn_date, amount_cents, currency, memo, deleted_at')
            .eq('company_id', companyId)
            .in('account_id', bankIds)
            .order('id')
            .range(from, to),
        );
  return {
    payouts: payouts.map((p) => ({
      id: p.id,
      amountCents: p.amount_cents,
      arrivalDate: p.arrival_date,
      currency: p.currency,
      status: p.status,
      deleted: p.deleted_at !== null,
    })),
    bankLines: lines
      .filter((l) => l.txn_id !== null)
      .map((l) => ({
        txnId: l.txn_id as string,
        txnDate: l.txn_date,
        amountCents: l.amount_cents,
        currency: l.currency,
        memo: l.memo,
        deleted: l.deleted_at !== null,
      })),
  };
}

/**
 * Replace the company's payout-to-deposit links with this set. A link is worked out from the cleaned
 * rows, not read from a source, so one that no longer holds (a deposit deleted in QuickBooks) is dropped.
 */
export async function writePayoutLinks(
  db: Db,
  input: { companyId: string; links: readonly PayoutLink[]; syncedAt: string },
): Promise<void> {
  const keep = new Set(input.links.map((l) => l.id));
  const existing = await allRows('links.existing', (from, to) =>
    db
      .from('record_links')
      .select('id')
      .eq('company_id', input.companyId)
      .eq('kind', 'stripe_payout_bank_deposit')
      .order('id')
      .range(from, to),
  );
  const stale = existing.map((r) => r.id).filter((id) => !keep.has(id));
  for (let i = 0; i < stale.length; i += CHUNK)
    unwrap(
      'links.dropStale',
      await db
        .from('record_links')
        .delete()
        .eq('company_id', input.companyId)
        .in('id', stale.slice(i, i + CHUNK)),
    );
  for (let i = 0; i < input.links.length; i += CHUNK)
    unwrap(
      'links.write',
      await db.from('record_links').upsert(
        input.links
          .slice(i, i + CHUNK)
          .map((l) => ({ ...l, company_id: input.companyId, synced_at: input.syncedAt })),
        { onConflict: 'company_id,id' },
      ),
    );
}
