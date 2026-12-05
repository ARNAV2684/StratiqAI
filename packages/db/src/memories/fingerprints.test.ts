// S12 · The gte-small step: stored fingerprints, on pretend clients. `match` asks `match_memories` as the person
// for the signed-in company only; `save` writes only the fingerprint, by the server, for that company's live
// memories; any other company is refused before the database is asked. (The policy and the trigger themselves
// are proven by pgTAP 0022.)
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { FINGERPRINT_LENGTH } from './index';
import { storedFingerprints } from './fingerprints';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';
const MEMORY = '10000000-0000-4000-8000-000000000001';
const print = Array.from({ length: FINGERPRINT_LENGTH }, (_, i) => (i === 0 ? 1 : 0));

type Call = [string, ...unknown[]];

/** A pretend client: `rpc` and `from(...)` chains answer with `result` and record every call. */
function pretendDb(result: { data: unknown; error: unknown } = { data: [], error: null }) {
  const calls: Call[] = [];
  const builder = (): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve(result);
          return (...args: unknown[]) => {
            calls.push([prop, ...args]);
            return builder();
          };
        },
      },
    );
  const db = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
    rpc: (name: string, args: unknown) => {
      calls.push(['rpc', name, args]);
      return builder();
    },
  } as unknown as Db;
  return { db, calls };
}

describe('storedFingerprints', () => {
  it('match asks match_memories as the person, naming the signed-in company, and keeps only sound rows', async () => {
    const user = pretendDb({
      data: [
        { id: MEMORY, similarity: 0.83 },
        { id: '10000000-0000-4000-8000-000000000002', similarity: 'NaN' },
      ],
      error: null,
    });
    const server = pretendDb();
    const got = await storedFingerprints({ userDb: user.db, serverDb: server.db, companyId: ACME }).match({
      companyId: ACME,
      fingerprint: print,
      limit: 50,
    });
    expect(got).toEqual([{ id: MEMORY, similarity: 0.83 }]);
    const [, name, args] = user.calls.find((c) => c[0] === 'rpc')!;
    expect(name).toBe('match_memories');
    expect(args).toMatchObject({ p_company_id: ACME, p_limit: 50 });
    expect(String((args as { p_fingerprint: string }).p_fingerprint)).toMatch(/^\[1,0,0/);
    expect(server.calls).toEqual([]);
  });

  it('save writes only the fingerprint, by the server, for this company’s live memories', async () => {
    const user = pretendDb();
    const server = pretendDb({ data: [{ id: MEMORY }], error: null });
    await storedFingerprints({ userDb: user.db, serverDb: server.db, companyId: ACME }).save({
      companyId: ACME,
      memoryId: MEMORY,
      fingerprint: print,
    });
    expect(user.calls).toEqual([]);
    const update = server.calls.find((c) => c[0] === 'update')!;
    expect(Object.keys(update[1] as object)).toEqual(['fingerprint']);
    expect(server.calls).toContainEqual(['eq', 'company_id', ACME]);
    expect(server.calls).toContainEqual(['eq', 'id', MEMORY]);
    // Never a forgotten memory: only suggestions and kept ones match.
    expect(server.calls).toContainEqual(['in', 'status', ['proposed', 'confirmed', 'edited']]);
  });

  it('missing asks as the person which of the company’s kept memories have no fingerprint, newest first', async () => {
    const user = pretendDb({
      data: [{ id: MEMORY }, { id: 42 }, { id: '10000000-0000-4000-8000-000000000003' }],
      error: null,
    });
    const server = pretendDb();
    const got = await storedFingerprints({ userDb: user.db, serverDb: server.db, companyId: ACME }).missing({
      companyId: ACME,
      limit: 500,
    });
    expect(got).toEqual([MEMORY, '10000000-0000-4000-8000-000000000003']);
    expect(user.calls).toContainEqual(['from', 'memories']);
    expect(user.calls).toContainEqual(['select', 'id']);
    expect(user.calls).toContainEqual(['eq', 'company_id', ACME]);
    // Kept memories only, as recall reads them: never a suggestion or a forgotten one.
    expect(user.calls).toContainEqual(['in', 'status', ['confirmed', 'edited']]);
    expect(user.calls).toContainEqual(['is', 'fingerprint', null]);
    expect(user.calls).toContainEqual(['order', 'created_at', { ascending: false }]);
    expect(user.calls).toContainEqual(['limit', 500]);
    expect(server.calls).toEqual([]);
  });

  it('a refused missing read is an error, never an empty list', async () => {
    const stored = storedFingerprints({
      userDb: pretendDb({ data: null, error: { code: '42501' } }).db,
      serverDb: pretendDb().db,
      companyId: ACME,
    });
    await expect(stored.missing({ companyId: ACME, limit: 500 })).rejects.toThrow(/missingFingerprints/);
  });

  it('refuses another company before asking the database', async () => {
    const user = pretendDb();
    const server = pretendDb();
    const stored = storedFingerprints({ userDb: user.db, serverDb: server.db, companyId: ACME });
    await expect(stored.missing({ companyId: GLOBEX, limit: 500 })).rejects.toThrow(/signed-in company/);
    await expect(stored.match({ companyId: GLOBEX, fingerprint: print, limit: 50 })).rejects.toThrow(
      /signed-in company/,
    );
    await expect(stored.save({ companyId: GLOBEX, memoryId: MEMORY, fingerprint: print })).rejects.toThrow(
      /signed-in company/,
    );
    expect([...user.calls, ...server.calls]).toEqual([]);
  });

  it('refuses a fingerprint of the wrong length, and a refused match is an error', async () => {
    const stored = storedFingerprints({
      userDb: pretendDb({ data: null, error: { code: '42501' } }).db,
      serverDb: pretendDb().db,
      companyId: ACME,
    });
    await expect(stored.match({ companyId: ACME, fingerprint: print.slice(1), limit: 50 })).rejects.toThrow();
    await expect(stored.match({ companyId: ACME, fingerprint: print, limit: 50 })).rejects.toThrow(
      /matchMemories/,
    );
    await expect(
      stored.save({ companyId: ACME, memoryId: MEMORY, fingerprint: [Number.NaN] }),
    ).rejects.toThrow();
  });

  it('needs the signed-in company', () => {
    expect(() =>
      storedFingerprints({ userDb: pretendDb().db, serverDb: pretendDb().db, companyId: '' }),
    ).toThrow();
  });
});
