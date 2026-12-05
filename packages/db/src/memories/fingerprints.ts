/**
 * S12 · The gte-small step (ADR-0025): stored meaning fingerprints, for recall. The chat route hands this to
 * `@stratiq/ai`'s `recallMemories` as `stored` only when the app's switch `NOVA_FINGERPRINTER` is `gte-small`
 * (Nova's own code may not import this package; `packages/ai/src/memory/stored.contract.test.ts` holds the shapes
 * together).
 *
 * - `missing` runs as the signed-in person: which kept memories have no fingerprint yet.
 * - `match` runs as the signed-in person (`match_memories`, security invoker): the table's policy decides what
 *   comes back, and the company is named in the call. Kept, current memories with a fingerprint only.
 * - `save` is the server's (`setFingerprint`, the only column it changes): for this company's memories only, and
 *   a forgotten memory is never written to (it matches no row; the database also empties a forgotten one).
 *
 * Every call names the signed-in company, and any other company is refused before the database is asked.
 */
import type { Db } from '../types';
import { DbError } from '../queries/accounts';
import { memoryWrites, toVectorLiteral } from './index';

export function storedFingerprints(input: { userDb: Db; serverDb: Db; companyId: string }) {
  if (!input.companyId) throw new Error('stored fingerprints need the signed-in company');
  const companyId = input.companyId;
  const writes = memoryWrites(input.serverDb);
  const ours = (operation: string, asked: string) => {
    if (asked !== companyId)
      throw new DbError(operation, 'wrong_company', 'fingerprints are for the signed-in company only');
  };
  return {
    /**
     * The ids of this company's kept memories with no fingerprint yet, newest first (recall's own order), at
     * most `limit`. Asked of the database because the memory reads leave the long column out, so a memory
     * can't say (the bug found on 5 Dec 2026). As the person: the table's policy decides what comes back.
     */
    async missing(q: { companyId: string; limit: number }): Promise<string[]> {
      const op = 'missingFingerprints';
      ours(op, q.companyId);
      const { data, error } = await input.userDb
        .from('memories')
        .select('id')
        .eq('company_id', companyId)
        .in('status', ['confirmed', 'edited'])
        .is('fingerprint', null)
        .order('created_at', { ascending: false })
        .order('id')
        .limit(q.limit);
      if (error) throw new DbError(op, error.code, 'the database refused it');
      return (data ?? []).map((r) => r.id).filter((id): id is string => typeof id === 'string');
    },
    /** This company's kept, current memories closest in meaning to a fingerprint, closest first. */
    async match(q: { companyId: string; fingerprint: readonly number[]; limit: number }) {
      const op = 'matchMemories';
      ours(op, q.companyId);
      const { data, error } = await input.userDb.rpc('match_memories', {
        p_company_id: companyId,
        p_fingerprint: toVectorLiteral(q.fingerprint),
        p_limit: q.limit,
      });
      if (error) throw new DbError(op, error.code, 'the database refused it');
      return (data ?? [])
        .filter((r) => typeof r.id === 'string' && Number.isFinite(Number(r.similarity)))
        .map((r) => ({ id: r.id, similarity: Number(r.similarity) }));
    },
    /** Keep a memory's fingerprint, made by gte-small during recall. */
    async save(q: { companyId: string; memoryId: string; fingerprint: readonly number[] }): Promise<void> {
      ours('setMemoryFingerprint', q.companyId);
      await writes.setFingerprint({ companyId, memoryId: q.memoryId, fingerprint: q.fingerprint });
    },
  };
}
