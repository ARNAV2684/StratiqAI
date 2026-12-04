// S12 · The gte-small step. The chat route hands `@stratiq/db/memories`' `storedFingerprints(...)` to recall as
// `stored`, and the store's memories carry `hasFingerprint`. This test holds the shapes together: if either side
// changes, this file stops type-checking. (A test may import `@stratiq/db/memories`; Nova's own code may not: the
// import wall `ai-reads-saved-runs`.)
import type { Memory, storedFingerprints } from '@stratiq/db/memories';
import { describe, expect, it } from 'vitest';
import type { RecallMemory, StoredFingerprints } from './recall';

describe('the store’s stored fingerprints fit what recall uses', () => {
  it('storedFingerprints is a StoredFingerprints, and a Memory says whether it has one', () => {
    const stored = (s: ReturnType<typeof storedFingerprints>): StoredFingerprints => s;
    const memory = (m: Memory): RecallMemory & { hasFingerprint: boolean } => m;
    expect([typeof stored, typeof memory]).toEqual(['function', 'function']);
  });
});
