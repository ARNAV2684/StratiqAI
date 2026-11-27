import {
  contentHash,
  type CursorKey,
  type CursorState,
  type CursorStore,
  type EventLedger,
  type RawPutResult,
  type RawRecord,
  type RawRecordInput,
  type RawRecordKey,
  type RawStore,
  type SecretStore,
  type Source,
} from '@stratiq/connectors/stripe-data';
import type { Json } from '../database.types';
import { DbError, unwrap, unwrapOne } from '../queries/accounts';
import type { Db, Row } from '../types';

/**
 * S6 chunk C · The connector library's storage interfaces over Postgres (ADR-0070). Thin adapters:
 * they behave exactly like the in-memory stores in packages/connectors/src/shared/memory-stores.ts,
 * and `stores.db.test.ts` runs the same checks against CI's throwaway database.
 *
 * Every function takes a client made with the server's own key. Nobody signed in can reach these
 * tables (S5.2.7, chunk C migration).
 */

const RAW_COLUMNS =
  'id, company_id, source, object_type, source_id, payload, payload_hash, version, sync_run_id, received_at, source_timestamp, deleted';
type RawRow = Pick<
  Row<'raw_records'>,
  | 'id'
  | 'company_id'
  | 'source'
  | 'object_type'
  | 'source_id'
  | 'payload'
  | 'payload_hash'
  | 'version'
  | 'sync_run_id'
  | 'received_at'
  | 'source_timestamp'
  | 'deleted'
>;

const PAGE = 1000;
const UNIQUE_VIOLATION = '23505';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toRaw(row: RawRow): RawRecord {
  return {
    id: String(row.id),
    companyId: row.company_id,
    source: row.source as Source,
    objectType: row.object_type,
    sourceId: row.source_id,
    payload: row.payload,
    hash: row.payload_hash,
    version: row.version,
    syncRunId: row.sync_run_id ?? '',
    receivedAt: row.received_at,
    sourceTimestamp: row.source_timestamp ?? 0,
    deleted: row.deleted,
  };
}

/** `like` treats `%` and `_` as wildcards; a Stripe ID may contain `_`. */
const likePrefix = (prefix: string): string => `${prefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Append-only raw copies in `raw_records`. */
export class SupabaseRawStore implements RawStore {
  constructor(private readonly db: Db) {}

  async latest(key: RawRecordKey): Promise<RawRecord | null> {
    const row = unwrap(
      'raw.latest',
      await this.db
        .from('raw_records')
        .select(RAW_COLUMNS)
        .eq('company_id', key.companyId)
        .eq('source', key.source)
        .eq('object_type', key.objectType)
        .eq('source_id', key.sourceId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    return row ? toRaw(row) : null;
  }

  async put(input: RawRecordInput): Promise<RawPutResult> {
    const hash = contentHash(input.hashOf === undefined ? input.payload : input.hashOf);
    const deleted = input.deleted ?? false;
    // Two writers may race on one object: the version key lets only one win, the other looks again.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const newest = await this.latest(input);
      if (newest && newest.hash === hash && newest.deleted === deleted)
        return { record: newest, inserted: false };
      const result = await this.db
        .from('raw_records')
        .insert({
          company_id: input.companyId,
          source: input.source,
          object_type: input.objectType,
          source_id: input.sourceId,
          payload: input.payload as Json,
          payload_hash: hash,
          version: (newest?.version ?? 0) + 1,
          sync_run_id: UUID.test(input.syncRunId) ? input.syncRunId : null,
          received_at: input.receivedAt,
          source_timestamp: Math.floor(input.sourceTimestamp),
          deleted,
        })
        .select(RAW_COLUMNS)
        .single();
      if (result.error?.code === UNIQUE_VIOLATION) continue;
      return { record: toRaw(unwrapOne('raw.put', result)), inserted: true };
    }
    throw new DbError('raw.put', UNIQUE_VIOLATION, 'too many writers on one object');
  }

  async listLatest(query: {
    companyId: string;
    source: Source;
    objectType: string;
    sourceIdPrefix?: string;
  }): Promise<RawRecord[]> {
    const newest = new Map<string, RawRecord>();
    for (let from = 0; ; from += PAGE) {
      let q = this.db
        .from('raw_records')
        .select(RAW_COLUMNS)
        .eq('company_id', query.companyId)
        .eq('source', query.source)
        .eq('object_type', query.objectType);
      if (query.sourceIdPrefix !== undefined) q = q.like('source_id', likePrefix(query.sourceIdPrefix));
      const rows = unwrap(
        'raw.listLatest',
        await q
          .order('source_id', { ascending: true })
          .order('version', { ascending: false })
          .range(from, from + PAGE - 1),
      );
      for (const row of rows ?? []) if (!newest.has(row.source_id)) newest.set(row.source_id, toRaw(row));
      if ((rows ?? []).length < PAGE) break;
    }
    return [...newest.values()];
  }

  async history(key: RawRecordKey): Promise<RawRecord[]> {
    const rows = unwrap(
      'raw.history',
      await this.db
        .from('raw_records')
        .select(RAW_COLUMNS)
        .eq('company_id', key.companyId)
        .eq('source', key.source)
        .eq('object_type', key.objectType)
        .eq('source_id', key.sourceId)
        .order('version', { ascending: true }),
    );
    return (rows ?? []).map(toRaw);
  }
}

/** Where each resumable job stopped, in `sync_cursors`. */
export class SupabaseCursorStore implements CursorStore {
  constructor(private readonly db: Db) {}

  async get(key: CursorKey): Promise<CursorState | null> {
    const row = unwrap(
      'cursor.get',
      await this.db
        .from('sync_cursors')
        .select('cursor, done, count, meta, updated_at')
        .eq('company_id', key.companyId)
        .eq('source', key.source)
        .eq('job', key.job)
        .eq('step', key.step)
        .maybeSingle(),
    );
    if (!row) return null;
    const meta = row.meta as Record<string, string>;
    return {
      cursor: row.cursor,
      done: row.done,
      count: row.count,
      meta: Object.keys(meta).length > 0 ? meta : undefined,
      updatedAt: row.updated_at,
    };
  }

  async set(key: CursorKey, state: CursorState): Promise<void> {
    unwrap(
      'cursor.set',
      await this.db.from('sync_cursors').upsert(
        {
          company_id: key.companyId,
          source: key.source,
          job: key.job,
          step: key.step,
          cursor: state.cursor,
          done: state.done,
          count: state.count,
          meta: state.meta ?? {},
          updated_at: state.updatedAt,
        },
        { onConflict: 'company_id,source,job,step' },
      ),
    );
  }

  async clearJob(key: Omit<CursorKey, 'step'>): Promise<void> {
    unwrap(
      'cursor.clearJob',
      await this.db
        .from('sync_cursors')
        .delete()
        .eq('company_id', key.companyId)
        .eq('source', key.source)
        .eq('job', key.job),
    );
  }
}

/** Events already handled, in `processed_events`. */
export class SupabaseEventLedger implements EventLedger {
  constructor(private readonly db: Db) {}

  async has(source: Source, eventId: string): Promise<boolean> {
    const row = unwrap(
      'events.has',
      await this.db
        .from('processed_events')
        .select('event_id')
        .eq('source', source)
        .eq('event_id', eventId)
        .maybeSingle(),
    );
    return row !== null;
  }

  async record(source: Source, eventId: string, atIso: string): Promise<boolean> {
    const result = await this.db
      .from('processed_events')
      .insert({ source, event_id: eventId, processed_at: atIso });
    if (result.error?.code === UNIQUE_VIOLATION) return false;
    unwrap('events.record', result);
    return true;
  }
}

/**
 * Connection secrets in Supabase Vault (ADR-0021), through the three functions only the server's key
 * may call. The value never appears in an error message.
 */
export class VaultSecretStore implements SecretStore {
  constructor(private readonly db: Db) {}

  async put(ref: string, value: string): Promise<void> {
    const { error } = await this.db.rpc('connection_secret_put', { p_ref: ref, p_value: value });
    if (error) throw new DbError('secret.put', error.code, 'could not store the connection secret');
  }

  async get(ref: string): Promise<string | null> {
    const { data, error } = await this.db.rpc('connection_secret_get', { p_ref: ref });
    if (error) throw new DbError('secret.get', error.code, 'could not read the connection secret');
    return data ?? null;
  }

  async delete(ref: string): Promise<void> {
    const { error } = await this.db.rpc('connection_secret_delete', { p_ref: ref });
    if (error) throw new DbError('secret.delete', error.code, 'could not delete the connection secret');
  }
}
