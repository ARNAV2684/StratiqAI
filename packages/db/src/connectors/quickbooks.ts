import { randomUUID } from 'node:crypto';
import {
  QB_CLEAN_TABLES,
  type KeyedLock,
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
