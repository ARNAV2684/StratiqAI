/**
 * S12.2.3 · What Nova's memory commands read and write with, for one signed-in person in their own company.
 * The chat route builds it and hands it to `@stratiq/ai`'s `runMemoryCommand` (Nova's own code may not import
 * this package: the import wall `ai-reads-saved-runs`); `packages/ai/src/memory/run-command.contract.test.ts`
 * holds the two shapes together.
 *
 * Every write names its person (`x-sq-actor`): without one, the database's lock on what a memory holds would
 * not run, so nothing is built without a person and a company (coordinator's condition, 3 Dec 2026).
 */
import type { Db } from '../types';
import { memoryReads, memoryWrites } from './index';

export function memoryCommandDeps(input: { userDb: Db; serverDb: Db; companyId: string; userId: string }) {
  if (!input.userId || !input.companyId)
    throw new Error('memory commands need the signed-in person and company');
  return {
    companyId: input.companyId,
    userId: input.userId,
    /** By the person's own client: the table's policy decides what comes back. */
    reads: memoryReads(input.userDb),
    /** By the server's client acting for the person (`x-sq-actor`): the role lock applies to every write. */
    writes: memoryWrites(input.serverDb),
  };
}
