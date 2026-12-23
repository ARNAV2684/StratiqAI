import { existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import {
  cleanStripeObject,
  connectionSecretRef,
  emptyStripeBatch,
  InMemoryRawStore,
  saveStripeDirectKeyConnection,
  loadStripeCredentials,
  type RawRecordInput,
} from '@stratiq/connectors/stripe-data';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../database.types';
import type { Db } from '../types';
import { emptyQbBatch, type QbLedgerLineRow } from '@stratiq/connectors/quickbooks';
import {
  readPayoutLinkInputs,
  retireQuickBooksCleanRows,
  saveQuickBooksConnectionRow,
  SupabaseKeyedLock,
  writePayoutLinks,
  writeQuickBooksCleanRows,
} from './quickbooks';
import { refreshDataCoverage } from './coverage';
import { SupabaseCursorStore, SupabaseEventLedger, SupabaseRawStore, VaultSecretStore } from './stores';
import {
  finishStripeSyncRun,
  getStripeConnection,
  saveStripeConnectionRow,
  startStripeSyncRun,
  writeStripeCleanRows,
} from './stripe-data';

/**
 * S6 chunk C · The Postgres adapters behave like the in-memory stores. These tests create and delete
 * rows, so they run ONLY in CI, against its throwaway local database (CLAUDE.md: tests that need a
 * database run only in CI). They are skipped unless STRATIQ_STORES_DB=1, and they refuse any database
 * that is not on this machine's loopback address, so they can never touch the cloud project.
 */
function localDatabase(): { url: string; key: string } | null {
  if (process.env.STRATIQ_STORES_DB !== '1') return null;
  const file = fileURLToPath(new URL('../../../../.env.local', import.meta.url));
  const env: Record<string, string> = existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
          .filter((m): m is RegExpMatchArray => m !== null)
          .map((m) => [m[1] as string, (m[2] as string).replace(/^["']|["']$/g, '')]),
      )
    : {};
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('STRATIQ_STORES_DB=1 needs the local stack in .env.local');
  const host = new URL(url).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost')
    throw new Error(`Refusing to run the store tests against ${host}: they run only on CI's local stack.`);
  return { url, key };
}

const target = localDatabase();

describe.skipIf(target === null)('connector stores on Postgres (CI only)', () => {
  let db: Db;
  const companyId = randomUUID();
  const at = (s: number) => new Date(Date.UTC(2026, 10, 1) + s * 1000).toISOString();

  beforeAll(async () => {
    if (!target) return;
    db = createClient<Database>(target.url, target.key, { auth: { persistSession: false } });
    const { error } = await db.from('companies').insert({ id: companyId, name: 'Store test co' });
    expect(error).toBeNull();
  });

  afterAll(async () => {
    if (!db) return;
    await new VaultSecretStore(db).delete(connectionSecretRef(companyId, 'stripe'));
    await db.from('processed_events').delete().like('event_id', `evt_${companyId}%`);
    await db.from('companies').delete().eq('id', companyId);
  });

  const input = (over: Partial<RawRecordInput>): RawRecordInput => ({
    companyId,
    source: 'stripe',
    objectType: 'customer',
    sourceId: 'cus_a_1',
    payload: { id: 'cus_a_1', name: 'A' },
    syncRunId: 'not-a-uuid',
    receivedAt: at(0),
    sourceTimestamp: 1_793_491_200,
    ...over,
  });

  it('raw: matches the in-memory store, version for version', async () => {
    const store = new SupabaseRawStore(db);
    const memory = new InMemoryRawStore();
    const steps: Partial<RawRecordInput>[] = [
      {}, // A
      {}, // A again: nothing written
      { payload: { id: 'cus_a_1', name: 'B' } }, // B
      { payload: { id: 'cus_a_1', name: 'A' } }, // back to A: a new version
      { payload: { id: 'cus_a_1', name: 'A' }, deleted: true }, // deleted: a new version
    ];
    for (const step of steps) {
      const [pg, mem] = [await store.put(input(step)), await memory.put(input(step))];
      expect([pg.inserted, pg.record.version, pg.record.hash, pg.record.deleted]).toEqual([
        mem.inserted,
        mem.record.version,
        mem.record.hash,
        mem.record.deleted,
      ]);
    }
    const history = await store.history(input({}));
    expect(history.map((r) => [r.version, (r.payload as { name: string }).name, r.deleted])).toEqual([
      [1, 'A', false],
      [2, 'B', false],
      [3, 'A', false],
      [4, 'A', true],
    ]);
    expect((await store.latest(input({})))?.version).toBe(4);
  });

  it('raw: a group ends exactly as one put after another would', async () => {
    const store = new SupabaseRawStore(db);
    const memory = new InMemoryRawStore();
    const of = (sourceId: string, payload: unknown, deleted = false) =>
      input({ objectType: 'charge', sourceId, payload, deleted });
    const groups = [
      [of('ch_1', { v: 1 }), of('ch_2', { v: 1 }), of('ch_1', { v: 1 }), of('ch_1', { v: 2 })],
      [of('ch_1', { v: 2 }), of('ch_2', { v: 1 }, true), of('ch_3', { v: 1 })],
      Array.from({ length: 250 }, (_, i) => of(`ch_many_${i}`, { i })),
    ];
    for (const group of groups) expect(await store.putMany(group)).toEqual(await memory.putMany(group));
    const latest = async (s: SupabaseRawStore | InMemoryRawStore) =>
      (await s.listLatest({ companyId, source: 'stripe', objectType: 'charge' }))
        .map((r) => `${r.sourceId} ${r.version} ${r.hash} ${r.deleted}`)
        .sort();
    expect(await latest(store)).toEqual(await latest(memory));
  });

  it('raw: listLatest gives the newest copy of each object, and the prefix is literal', async () => {
    const store = new SupabaseRawStore(db);
    await store.put(input({ objectType: 'invoice_line', sourceId: 'in_1/il_1', payload: { id: 'il_1' } }));
    await store.put(
      input({ objectType: 'invoice_line', sourceId: 'in_1/il_1', payload: { id: 'il_1', v: 2 } }),
    );
    await store.put(input({ objectType: 'invoice_line', sourceId: 'in_1/il_2', payload: { id: 'il_2' } }));
    await store.put(input({ objectType: 'invoice_line', sourceId: 'inX1/il_3', payload: { id: 'il_3' } }));
    const lines = await store.listLatest({
      companyId,
      source: 'stripe',
      objectType: 'invoice_line',
      sourceIdPrefix: 'in_1/',
    });
    expect(lines.map((r) => [r.sourceId, r.version]).sort()).toEqual([
      ['in_1/il_1', 2],
      ['in_1/il_2', 1],
    ]);
  });

  it('cursors: set, read back, clear one job', async () => {
    const cursors = new SupabaseCursorStore(db);
    const key = { companyId, source: 'stripe' as const, job: 'first-load', step: 'invoice' };
    expect(await cursors.get(key)).toBeNull();
    await cursors.set(key, {
      cursor: 'in_9',
      done: false,
      count: 9,
      meta: { windowStart: '1' },
      updatedAt: at(1),
    });
    await cursors.set(key, { cursor: 'in_19', done: true, count: 19, updatedAt: at(2) });
    const saved = await cursors.get(key);
    expect(saved && new Date(saved.updatedAt).getTime()).toBe(new Date(at(2)).getTime());
    expect({ ...saved, updatedAt: undefined }).toEqual({
      cursor: 'in_19',
      done: true,
      count: 19,
      meta: undefined,
      updatedAt: undefined,
    });
    await cursors.clearJob({ companyId, source: 'stripe', job: 'first-load' });
    expect(await cursors.get(key)).toBeNull();
  });

  it('events: each is recorded once', async () => {
    const ledger = new SupabaseEventLedger(db);
    const id = `evt_${companyId}_1`;
    expect(await ledger.has('stripe', id)).toBe(false);
    expect(await ledger.record('stripe', id, at(3))).toBe(true);
    expect(await ledger.record('stripe', id, at(4))).toBe(false);
    expect(await ledger.has('stripe', id)).toBe(true);
  });

  it('secrets and the connection: the key sits in Vault, the row holds only its name', async () => {
    const secrets = new VaultSecretStore(db);
    const record = await saveStripeDirectKeyConnection({
      companyId,
      userId: randomUUID(),
      key: 'rk_test_storetest',
      secrets,
      nowIso: at(5),
    });
    // connected_by references a real profile; empty (a script) is stored as nobody.
    const row = await saveStripeConnectionRow(db, { ...record, connectedBy: '' });
    expect(row).toMatchObject({
      status: 'connected',
      method: 'direct_key',
      token_ref: connectionSecretRef(companyId, 'stripe'),
      external_account_id: null,
      livemode: false,
    });
    expect(JSON.stringify(row)).not.toContain('rk_test_storetest');
    expect(await loadStripeCredentials({ companyId, secrets })).toEqual({
      kind: 'direct-key',
      key: 'rk_test_storetest',
    });

    const runId = await startStripeSyncRun(db, {
      companyId,
      connectionId: row.id,
      kind: 'first_load',
      startedAt: at(6),
    });
    await finishStripeSyncRun(db, {
      syncRunId: runId,
      companyId,
      status: 'succeeded',
      finishedAt: at(7),
      counts: { customer: 1 },
    });
    const synced = (await getStripeConnection(db, companyId))?.last_synced_at;
    expect(synced && new Date(synced).getTime()).toBe(new Date(at(7)).getTime());
  });

  it('cleaned rows: written, then replaced by the newer version', async () => {
    const store = new SupabaseRawStore(db);
    const customer = {
      id: 'cus_w_1',
      object: 'customer',
      name: 'Old name',
      created: 1_793_491_200,
      livemode: false,
    };
    await store.put(input({ sourceId: 'cus_w_1', payload: customer }));
    const ctx = { companyId, livemode: false };
    await writeStripeCleanRows(
      db,
      cleanStripeObject(await store.history(input({ sourceId: 'cus_w_1' })), ctx),
      at(8),
    );
    await store.put(input({ sourceId: 'cus_w_1', payload: { ...customer, name: 'New name' } }));
    const batch = cleanStripeObject(
      await store.history(input({ sourceId: 'cus_w_1' })),
      ctx,
      emptyStripeBatch(),
    );
    expect(await writeStripeCleanRows(db, batch, at(9))).toMatchObject({ stripe_customers: 1 });
    const { data } = await db.from('stripe_customers').select('*').eq('company_id', companyId);
    expect(data).toEqual([
      expect.objectContaining({
        id: 'stripe:customer:cus_w_1',
        name: 'New name',
        version: 2,
        is_non_usd: false,
      }),
    ]);
  });

  // ----- QuickBooks (S7 chunk C) -----

  it('the token lock lets one holder at a time, across separate requests', async () => {
    const lock = new SupabaseKeyedLock(db, { ttlSeconds: 30, pollMs: 50, waitMs: 10_000 });
    const key = `quickbooks-token:${companyId}`;
    const order: string[] = [];
    const job = (name: string) => async () => {
      order.push(`${name}:in`);
      await new Promise((r) => setTimeout(r, 300));
      order.push(`${name}:out`);
    };
    await Promise.all([lock.withLock(key, job('a')), lock.withLock(key, job('b'))]);
    // Never interleaved: one finishes before the other starts.
    expect([order.slice(0, 2), order.slice(2)].every(([i, o]) => i?.slice(0, 1) === o?.slice(0, 1))).toBe(
      true,
    );
    const { data } = await db.from('connector_locks').select('key').eq('key', key);
    expect(data).toEqual([]);
  });

  it('a QuickBooks connection keeps its environment and expiry, never the realm or tokens', async () => {
    const row = await saveQuickBooksConnectionRow(db, {
      companyId,
      source: 'quickbooks',
      status: 'connected',
      scopes: ['com.intuit.quickbooks.accounting'],
      tokenRef: `connection/quickbooks/${companyId}`,
      externalAccountHash: 'a'.repeat(64),
      environment: 'sandbox',
      refreshTokenExpiresAt: at(100 * 86_400),
      connectedBy: '',
      connectedAt: at(10),
      disconnectedAt: null,
    });
    expect(row).toMatchObject({
      method: 'oauth',
      environment: 'sandbox',
      livemode: false,
      external_account_id: null,
    });
  });

  it('a re-pulled ledger month replaces its lines: a line gone from QuickBooks is marked, never erased', async () => {
    const line = (txn: string): QbLedgerLineRow => ({
      id: `qb:line:${txn}:35:1`,
      company_id: companyId,
      source: 'quickbooks',
      source_id: `${txn}:35:1`,
      currency: 'usd',
      raw_ref: 'raw_records/1#' + txn,
      version: 1,
      deleted_at: null,
      txn_id: `qb:txn:${txn}`,
      txn_type: 'Check',
      txn_date: '2026-10-05',
      doc_number: null,
      account_id: 'qb:account:35',
      amount_cents: -1000,
      balance_cents: 0,
      line_order: Number(txn),
      counterparty_id: null,
      memo: null,
      basis: 'accrual',
      is_opening_balance: false,
    });
    const first = { ...emptyQbBatch(), qb_ledger_lines: [line('1'), line('2')] };
    await writeQuickBooksCleanRows(db, { companyId, rows: first, months: ['2026-10'], syncedAt: at(20) });
    const second = { ...emptyQbBatch(), qb_ledger_lines: [line('1')] };
    const written = await writeQuickBooksCleanRows(db, {
      companyId,
      rows: second,
      months: ['2026-10'],
      syncedAt: at(30),
    });
    expect(written.ledger_lines_marked_deleted).toBe(1);
    const { data } = await db
      .from('qb_ledger_lines')
      .select('id, deleted_at')
      .eq('company_id', companyId)
      .order('id');
    expect(data?.map((r) => [r.id, r.deleted_at !== null])).toEqual([
      ['qb:line:1:35:1', false],
      ['qb:line:2:35:1', true],
    ]);
  });

  it('payout links: the inputs are read back, and a rewrite drops a link that no longer holds', async () => {
    const inputs = await readPayoutLinkInputs(db, companyId);
    expect(inputs.payouts).toEqual([]);
    const link = (n: string) => ({
      id: `link:payout:po_${n}`,
      kind: 'stripe_payout_bank_deposit' as const,
      stripe_payout_id: `stripe:payout:po_${n}`,
      qb_txn_id: `qb:txn:${n}`,
    });
    await writePayoutLinks(db, { companyId, links: [link('1'), link('2')], syncedAt: at(40) });
    await writePayoutLinks(db, { companyId, links: [link('1')], syncedAt: at(50) });
    const { data } = await db.from('record_links').select('id').eq('company_id', companyId).order('id');
    expect(data?.map((r) => r.id)).toEqual(['link:payout:po_1']);
  });

  it("data coverage: from this company's stored rows only; a failed or unfinished sync never moves it on", async () => {
    const own = randomUUID();
    const other = randomUUID();
    // Every row of one insert names the same columns: a column one row leaves out is sent as null for
    // it, not its default (companies.timezone is not null).
    const inserted = await db.from('companies').insert([
      { id: own, name: 'Coverage test co', timezone: 'America/Los_Angeles' },
      { id: other, name: 'Coverage other co', timezone: 'UTC' },
    ]);
    expect(inserted.error).toBeNull();
    try {
      const connection = (company: string, source: 'quickbooks' | 'stripe') => ({
        company_id: company,
        source,
        status: 'connected',
      });
      expect(
        (
          await db
            .from('connections')
            .insert([
              connection(own, 'quickbooks'),
              connection(own, 'stripe'),
              connection(other, 'quickbooks'),
            ])
        ).error,
      ).toBeNull();

      const line = (company: string, n: number, txnDate: string, deletedAt: string | null = null) => ({
        company_id: company,
        id: `qb:line:${n}:1:1`,
        source_id: `${n}:1:1`,
        currency: 'usd',
        txn_id: `qb:txn:${n}`,
        txn_type: 'Check',
        txn_date: txnDate,
        account_id: 'qb:account:1',
        amount_cents: -100,
        line_order: 1,
        deleted_at: deletedAt,
      });
      expect(
        (
          await db.from('qb_ledger_lines').insert([
            line(own, 1, '2026-06-20'),
            line(own, 2, '2026-09-01'),
            // Deleted in QuickBooks: no longer part of the books, so it can't move the start back.
            line(own, 3, '2026-01-05', at(0)),
            // Another company's older books never count.
            line(other, 4, '2025-01-01'),
          ])
        ).error,
      ).toBeNull();

      const run = (company: string, source: 'quickbooks' | 'stripe', status: string, startedAt: string) => ({
        company_id: company,
        source,
        kind: 'refresh',
        status,
        started_at: startedAt,
        finished_at: status === 'running' ? null : startedAt,
      });
      expect(
        (
          await db.from('sync_runs').insert([
            run(own, 'quickbooks', 'succeeded', '2026-12-03T18:00:00Z'),
            run(own, 'stripe', 'succeeded', '2026-12-03T18:05:00Z'),
            // Later Stripe syncs that failed or haven't finished never move the date on.
            run(own, 'stripe', 'failed', '2026-12-05T18:00:00Z'),
            run(own, 'stripe', 'running', '2026-12-06T18:00:00Z'),
            run(other, 'quickbooks', 'succeeded', '2026-12-20T18:00:00Z'),
          ])
        ).error,
      ).toBeNull();

      // 3 Dec 10:00 in Los Angeles: 2 Dec is the last whole day both sources read.
      expect(await refreshDataCoverage(db, own)).toEqual({
        written: true,
        coveredFrom: '2026-06-20',
        dataAsOf: '2026-12-02',
      });
      const notes = async () =>
        (
          await db
            .from('data_coverage')
            .select('company_id, covered_from, data_as_of')
            .in('company_id', [own, other])
            .order('company_id')
        ).data;
      expect(await notes()).toEqual([
        { company_id: own, covered_from: '2026-06-20', data_as_of: '2026-12-02' },
      ]);

      // Nothing to say (QuickBooks disconnected): the note stays as it was.
      expect(
        (
          await db
            .from('connections')
            .update({ status: 'disconnected' })
            .eq('company_id', own)
            .eq('source', 'quickbooks')
        ).error,
      ).toBeNull();
      expect(await refreshDataCoverage(db, own)).toEqual({
        written: false,
        reason: 'QuickBooks is not connected',
      });
      expect(await notes()).toEqual([
        { company_id: own, covered_from: '2026-06-20', data_as_of: '2026-12-02' },
      ]);
    } finally {
      await db.from('companies').delete().in('id', [own, other]);
    }
  });

  it("another QuickBooks company (QB-B): the old one's cleaned rows are marked deleted; Stripe's stay", async () => {
    const own = randomUUID();
    expect((await db.from('companies').insert({ id: own, name: 'Realm switch co' })).error).toBeNull();
    try {
      // Every row of one insert names the same columns (lesson E84).
      const party = (source: 'quickbooks' | 'stripe', n: string) => ({
        company_id: own,
        id: `${source === 'quickbooks' ? 'qb:customer' : 'stripe:customer'}:${n}`,
        source,
        source_id: n,
        currency: 'usd',
        kind: 'customer',
        name: `Customer ${n}`,
        deleted_at: null,
      });
      expect(
        (await db.from('counterparties').insert([party('quickbooks', '1'), party('stripe', 'cus_1')])).error,
      ).toBeNull();
      expect(
        (
          await db.from('qb_accounts').insert({
            company_id: own,
            id: 'qb:account:35',
            source_id: '35',
            currency: 'usd',
            name: 'Checking',
            fully_qualified_name: 'Checking',
            account_type: 'Bank',
            cash_flow_class: 'cash',
          })
        ).error,
      ).toBeNull();

      const marked = await retireQuickBooksCleanRows(db, { companyId: own, atIso: at(60) });
      expect(marked).toEqual({ qb_accounts: 1, qb_ledger_lines: 0, qb_report_totals: 0, counterparties: 1 });
      const parties = (
        await db.from('counterparties').select('id, deleted_at').eq('company_id', own).order('id')
      ).data;
      expect(parties?.map((r) => [r.id, r.deleted_at !== null])).toEqual([
        ['qb:customer:1', true],
        ['stripe:customer:cus_1', false],
      ]);
      const account = (await db.from('qb_accounts').select('deleted_at').eq('company_id', own).single()).data;
      expect(account?.deleted_at).not.toBeNull();
      // Nothing is erased, and a second run marks nothing more.
      expect(await retireQuickBooksCleanRows(db, { companyId: own, atIso: at(70) })).toEqual({
        qb_accounts: 0,
        qb_ledger_lines: 0,
        qb_report_totals: 0,
        counterparties: 0,
      });
    } finally {
      await db.from('companies').delete().eq('id', own);
    }
  });
});
