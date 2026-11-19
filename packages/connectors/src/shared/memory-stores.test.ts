import { describe, expect, it } from 'vitest';
import { contentHash, stableStringify } from './hash';
import { InMemoryCursorStore, InMemoryEventLedger, InMemoryRawStore } from './memory-stores';

const key = { companyId: 'co_1', source: 'stripe' as const, objectType: 'customer', sourceId: 'cus_1' };
const base = { ...key, syncRunId: 'run_1', receivedAt: '2026-11-19T00:00:00.000Z', sourceTimestamp: 100 };

describe('content hash', () => {
  it('ignores key order and differs when content differs', () => {
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: null }] })).toBe('{"a":[2,{"c":null,"d":1}],"b":1}');
    expect(contentHash({ a: 1, b: 2 })).toBe(contentHash({ b: 2, a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
  });
});

describe('raw store (append-only, doubles impossible)', () => {
  it('stores the same content once, however often it arrives', async () => {
    const store = new InMemoryRawStore();
    const first = await store.put({ ...base, payload: { id: 'cus_1', name: 'Atlas' } });
    const again = await store.put({ ...base, payload: { name: 'Atlas', id: 'cus_1' }, syncRunId: 'run_2' });
    expect(first.inserted).toBe(true);
    expect(again.inserted).toBe(false);
    expect(again.record.id).toBe(first.record.id);
    expect(store.all()).toHaveLength(1);
  });

  it('appends a new version when the content changes and keeps every older version', async () => {
    const store = new InMemoryRawStore();
    await store.put({ ...base, payload: { id: 'cus_1', name: 'Atlas' } });
    const v2 = await store.put({ ...base, payload: { id: 'cus_1', name: 'Atlas Robotics' } });
    const v3 = await store.put({ ...base, payload: { id: 'cus_1', name: 'Atlas' } });
    expect([v2.record.version, v3.record.version]).toEqual([2, 3]);
    expect((await store.history(key)).map((r) => (r.payload as { name: string }).name)).toEqual([
      'Atlas',
      'Atlas Robotics',
      'Atlas',
    ]);
    expect((await store.latest(key))?.version).toBe(3);
  });

  it('marks a delete as a new version and never erases', async () => {
    const store = new InMemoryRawStore();
    await store.put({ ...base, payload: { id: 'cus_1' } });
    const gone = await store.put({ ...base, payload: { id: 'cus_1' }, deleted: true });
    expect(gone.inserted).toBe(true);
    expect(gone.record).toMatchObject({ version: 2, deleted: true });
    expect(await store.history(key)).toHaveLength(2);
  });

  it('keeps a private copy of the payload', async () => {
    const store = new InMemoryRawStore();
    const payload = { id: 'cus_1', tags: ['a'] };
    await store.put({ ...base, payload });
    payload.tags.push('b');
    expect((await store.latest(key))?.payload).toEqual({ id: 'cus_1', tags: ['a'] });
  });

  it('lists the newest version per object, by type, company and ID prefix', async () => {
    const store = new InMemoryRawStore();
    await store.put({ ...base, payload: { v: 1 } });
    await store.put({ ...base, payload: { v: 2 } });
    await store.put({ ...base, sourceId: 'cus_2', payload: {} });
    await store.put({ ...base, companyId: 'co_2', payload: {} });
    await store.put({ ...base, objectType: 'invoice_line', sourceId: 'in_1/il_1', payload: {} });
    await store.put({ ...base, objectType: 'invoice_line', sourceId: 'in_2/il_9', payload: {} });
    const customers = await store.listLatest({ companyId: 'co_1', source: 'stripe', objectType: 'customer' });
    expect(customers.map((r) => [r.sourceId, r.version])).toEqual([
      ['cus_1', 2],
      ['cus_2', 1],
    ]);
    const lines = await store.listLatest({
      companyId: 'co_1',
      source: 'stripe',
      objectType: 'invoice_line',
      sourceIdPrefix: 'in_1/',
    });
    expect(lines.map((r) => r.sourceId)).toEqual(['in_1/il_1']);
  });
});

describe('cursor store and event ledger', () => {
  it('saves one position per step and clears a whole job', async () => {
    const cursors = new InMemoryCursorStore();
    const job = { companyId: 'co_1', source: 'stripe' as const, job: 'first-load' };
    const state = { cursor: 'cus_9', done: false, count: 100, updatedAt: 't', meta: { windowStart: '1' } };
    await cursors.set({ ...job, step: 'customer' }, state);
    await cursors.set({ ...job, job: 'catch-up', step: 'events' }, { ...state, cursor: '5' });
    expect(await cursors.get({ ...job, step: 'customer' })).toEqual(state);
    expect(await cursors.get({ ...job, step: 'invoice' })).toBeNull();
    await cursors.clearJob(job);
    expect(await cursors.get({ ...job, step: 'customer' })).toBeNull();
    expect((await cursors.get({ ...job, job: 'catch-up', step: 'events' }))?.cursor).toBe('5');
  });

  it('records an event once', async () => {
    const ledger = new InMemoryEventLedger();
    expect(await ledger.has('stripe', 'evt_1')).toBe(false);
    expect(await ledger.record('stripe', 'evt_1', 't')).toBe(true);
    expect(await ledger.record('stripe', 'evt_1', 't')).toBe(false);
    expect(await ledger.has('stripe', 'evt_1')).toBe(true);
    expect(await ledger.has('quickbooks', 'evt_1')).toBe(false);
  });
});
