// S12.3.3 · The chat route builds recall's reads from `@stratiq/db/memories` and hands them to `recallMemories`.
// This test holds the two shapes together: if the memory store changes shape, this file stops type-checking. (A
// test may import `@stratiq/db/memories`; Nova's own code may not: the import wall `ai-reads-saved-runs`.)
import { LIST_MAX, memoryRecallDeps, type Memory } from '@stratiq/db/memories';
import { describe, expect, it } from 'vitest';
import { RECALL_READ_MAX, type RecallDeps, type RecallMemory } from './recall';

describe('the memory store fits what recall uses', () => {
  it('memoryRecallDeps returns a RecallDeps, and a stored memory is a RecallMemory', () => {
    const fits = (input: Parameters<typeof memoryRecallDeps>[0]): RecallDeps => memoryRecallDeps(input);
    const memory = (m: Memory): RecallMemory => m;
    expect(typeof fits).toBe('function');
    expect(typeof memory).toBe('function');
  });

  it('recall’s read cap is the store’s list cap', () => {
    expect(RECALL_READ_MAX).toBe(LIST_MAX);
  });

  it('no recall without the signed-in company', () => {
    const db = {} as never;
    expect(memoryRecallDeps({ userDb: db, companyId: 'c' })).toMatchObject({ companyId: 'c' });
    expect(() => memoryRecallDeps({ userDb: db, companyId: '' })).toThrow();
  });
});
