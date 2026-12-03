/**
 * S12.3.3 · What Nova's recall reads with, for one signed-in person in their own company. The chat route builds
 * it and hands it to `@stratiq/ai`'s `recallMemories` (Nova's own code may not import this package: the import
 * wall `ai-reads-saved-runs`); `packages/ai/src/memory/recall.contract.test.ts` holds the two shapes together.
 *
 * The coordinator's conditions (4 Dec 2026):
 * - the company is named in the query itself, not left to the table's policy alone: one person can belong to
 *   several companies, and the policy would let each of them through (`memoryReads.list` filters on
 *   `company_id` and drops any other company's row that still came back);
 * - the read is bounded and ordered: kept memories only, newest first, at most `LIST_MAX`.
 */
import type { Db } from '../types';
import { memoryReads } from './index';

export function memoryRecallDeps(input: { userDb: Db; companyId: string }) {
  if (!input.companyId) throw new Error('recall needs the signed-in company');
  const reads = memoryReads(input.userDb);
  const companyId = input.companyId;
  return {
    companyId,
    reads: {
      /** This company's kept memories, newest first, at most `LIST_MAX`, by the person's own client. */
      async list(q: { companyId: string }) {
        if (q.companyId !== companyId) throw new Error('recall reads only the signed-in company');
        return reads.list({ companyId, show: 'kept' });
      },
    },
  };
}
