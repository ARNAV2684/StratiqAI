import {
  STRIPE_CLEAN_TABLES,
  type StripeCleanBatch,
  type StripeConnectionRecord,
} from '@stratiq/connectors/stripe-data';
import { unwrap, unwrapOne } from '../queries/accounts';
import type { Db, Insert, Row } from '../types';

/**
 * S6 chunk C · The Stripe data connection, its sync runs and its cleaned rows in the database.
 * Server key only. Nothing here holds a secret: the `connections` row keeps the secret's name and a
 * fingerprint of the account (ADR-0071).
 */

// ----- connections --------------------------------------------------------------------------------

const STATUS: Record<StripeConnectionRecord['status'], string> = {
  connected: 'connected',
  disconnected: 'disconnected',
  broken: 'error',
};
const METHOD: Record<StripeConnectionRecord['method'], string> = {
  connect: 'connect',
  'direct-key': 'direct_key',
  // The column's rule allows connect, direct_key and oauth; the Stripe App is OAuth (ADR-0103).
  'app-oauth': 'oauth',
};

/** Create or replace the company's Stripe connection row from what the library returned. */
export async function saveStripeConnectionRow(
  db: Db,
  record: StripeConnectionRecord,
): Promise<Row<'connections'>> {
  return unwrapOne(
    'stripe.saveConnection',
    await db
      .from('connections')
      .upsert(
        {
          company_id: record.companyId,
          source: 'stripe',
          status: STATUS[record.status],
          method: METHOD[record.method],
          scopes: record.scopes,
          token_ref: record.tokenRef,
          external_account_hash: record.externalAccountHash,
          external_account_id: null,
          livemode: record.livemode,
          // A profile's ID, or empty when a script connected it (the practice sandbox).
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

export async function getStripeConnection(db: Db, companyId: string): Promise<Row<'connections'> | null> {
  return unwrap(
    'stripe.getConnection',
    await db.from('connections').select('*').eq('company_id', companyId).eq('source', 'stripe').maybeSingle(),
  );
}

/** The companies connected to one Stripe account (for an incoming webhook's `account`). */
export async function findStripeConnectionsByAccountHash(
  db: Db,
  externalAccountHash: string,
): Promise<Row<'connections'>[]> {
  return (
    unwrap(
      'stripe.findByAccount',
      await db
        .from('connections')
        .select('*')
        .eq('source', 'stripe')
        .eq('external_account_hash', externalAccountHash)
        .neq('status', 'disconnected'),
    ) ?? []
  );
}

export async function markStripeConnection(
  db: Db,
  companyId: string,
  change: { status: 'connected' | 'disconnected' | 'error'; atIso: string },
): Promise<void> {
  const update: Partial<Insert<'connections'>> = { status: change.status };
  if (change.status === 'disconnected') update.disconnected_at = change.atIso;
  unwrap(
    'stripe.markConnection',
    await db.from('connections').update(update).eq('company_id', companyId).eq('source', 'stripe'),
  );
}

// ----- sync runs ----------------------------------------------------------------------------------

export type StripeSyncKind = 'first_load' | 'nightly' | 'refresh';

export async function startStripeSyncRun(
  db: Db,
  input: { companyId: string; connectionId: string | null; kind: StripeSyncKind; startedAt: string },
): Promise<string> {
  const row = unwrapOne(
    'stripe.startSync',
    await db
      .from('sync_runs')
      .insert({
        company_id: input.companyId,
        connection_id: input.connectionId,
        source: 'stripe',
        kind: input.kind,
        status: 'running',
        started_at: input.startedAt,
      })
      .select('id')
      .single(),
  );
  return row.id;
}

/**
 * Close a sync run. `counts` holds numbers of rows per object type, never amounts. `error` is in
 * words and is cut to the column's limit; it must never hold a token or a payload.
 */
export async function finishStripeSyncRun(
  db: Db,
  input: {
    syncRunId: string;
    companyId: string;
    status: 'succeeded' | 'failed';
    finishedAt: string;
    counts: Record<string, number>;
    error?: string;
  },
): Promise<void> {
  unwrap(
    'stripe.finishSync',
    await db
      .from('sync_runs')
      .update({
        status: input.status,
        finished_at: input.finishedAt,
        counts: input.counts,
        error: input.error ? input.error.slice(0, 2000) : null,
      })
      .eq('id', input.syncRunId),
  );
  if (input.status === 'succeeded')
    unwrap(
      'stripe.lastSynced',
      await db
        .from('connections')
        .update({ last_synced_at: input.finishedAt })
        .eq('company_id', input.companyId)
        .eq('source', 'stripe'),
    );
}

// ----- cleaned rows -------------------------------------------------------------------------------

const CHUNK = 500;

/**
 * Write the cleaned rows (S6.4) into the `stripe_*` tables, keyed by (`company_id`, `id`). A row
 * already there is replaced by its newer version; nothing is deleted (deletions arrive as rows with
 * `deleted_at`). Returns how many rows each table received.
 */
export async function writeStripeCleanRows(
  db: Db,
  rows: StripeCleanBatch,
  syncedAt: string,
): Promise<Record<string, number>> {
  const written: Record<string, number> = {};
  for (const table of STRIPE_CLEAN_TABLES) {
    const list = rows[table];
    written[table] = list.length;
    for (let i = 0; i < list.length; i += CHUNK) {
      const chunk = list.slice(i, i + CHUNK).map((row) => ({ ...row, synced_at: syncedAt }));
      unwrap(
        `stripe.write.${table}`,
        // The cleaned row types are exactly the canonical shape, which these tables hold.
        await db.from(table).upsert(chunk as never, { onConflict: 'company_id,id' }),
      );
    }
  }
  return written;
}

// ----- for the jobs and routes (S6 chunk D) -------------------------------------------------------

/** Running counts per object type while a sync reads (the "reading your books" screen). */
export async function updateStripeSyncProgress(
  db: Db,
  syncRunId: string,
  counts: Record<string, number>,
): Promise<void> {
  unwrap('stripe.progress', await db.from('sync_runs').update({ counts }).eq('id', syncRunId));
}

/** Close every running Stripe sync of a company as failed (when a job gives up). */
export async function failRunningStripeSyncs(
  db: Db,
  input: { companyId: string; finishedAt: string; error: string },
): Promise<void> {
  unwrap(
    'stripe.failRunning',
    await db
      .from('sync_runs')
      .update({ status: 'failed', finished_at: input.finishedAt, error: input.error.slice(0, 2000) })
      .eq('company_id', input.companyId)
      .eq('source', 'stripe')
      .eq('status', 'running'),
  );
}

export interface ConnectedStripeCompany {
  companyId: string;
  connectionId: string;
  livemode: boolean;
  timezone: string;
  isTestCompany: boolean;
  /** The client's own status: a paused or closed one isn't read overnight. */
  status: string | null;
}

/** Every company with a working Stripe connection, with its timezone (for the nightly run). */
export async function listConnectedStripeCompanies(db: Db): Promise<ConnectedStripeCompany[]> {
  const rows = unwrap(
    'stripe.listConnected',
    await db
      .from('connections')
      .select('id, company_id, livemode, companies(timezone, is_test, status)')
      .eq('source', 'stripe')
      .eq('status', 'connected'),
  );
  return (rows ?? []).map((r) => ({
    companyId: r.company_id,
    connectionId: r.id,
    livemode: r.livemode ?? false,
    timezone: r.companies?.timezone ?? 'UTC',
    isTestCompany: r.companies?.is_test ?? false,
    status: r.companies?.status ?? null,
  }));
}

/** When this company's "Refresh now" syncs started in the last day, and whether a sync is running. */
export async function recentStripeSyncs(
  db: Db,
  companyId: string,
  sinceIso: string,
): Promise<{ refreshesMs: number[]; running: boolean }> {
  const rows = unwrap(
    'stripe.recentSyncs',
    await db
      .from('sync_runs')
      .select('kind, status, started_at')
      .eq('company_id', companyId)
      .eq('source', 'stripe')
      .or(`status.eq.running,started_at.gte.${sinceIso}`),
  );
  const list = rows ?? [];
  return {
    refreshesMs: list.filter((r) => r.kind === 'refresh').map((r) => Date.parse(r.started_at)),
    running: list.some((r) => r.status === 'running'),
  };
}

/** The company's most recent Stripe sync, or null (S6.5.1, the Connections page). */
export async function latestStripeSyncRun(db: Db, companyId: string): Promise<Row<'sync_runs'> | null> {
  return unwrap(
    'stripe.latestSync',
    await db
      .from('sync_runs')
      .select('*')
      .eq('company_id', companyId)
      .eq('source', 'stripe')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
}
