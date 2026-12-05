// S12 · The gte-small step. The chat route hands `@stratiq/db/memories`' `storedFingerprints(...)` to recall as
// `stored`, and the store's memories are recall's memories. This test holds the shapes together: if either side
// changes, this file stops type-checking. (A test may import `@stratiq/db/memories`; Nova's own code may not: the
// import wall `ai-reads-saved-runs`.)
//
// Which memories have no fingerprint is asked of the database (`missing`), never read off a memory: the store's
// reads leave the long column out, so a memory can't know (the bug found on 5 Dec 2026). A memory that claimed
// it would fail to compile here.
import type { Memory, storedFingerprints } from '@stratiq/db/memories';
import { describe, expect, it } from 'vitest';
import type { RecallMemory, StoredFingerprints } from './recall';

type Claims<T> = 'hasFingerprint' extends keyof T ? true : false;

describe('the store’s stored fingerprints fit what recall uses', () => {
  it('storedFingerprints is a StoredFingerprints, and a Memory is a RecallMemory', () => {
    const stored = (s: ReturnType<typeof storedFingerprints>): StoredFingerprints => s;
    const memory = (m: Memory): RecallMemory => m;
    expect([typeof stored, typeof memory]).toEqual(['function', 'function']);
  });

  it('neither a Memory nor a RecallMemory says whether it has a fingerprint', () => {
    const memoryClaims: Claims<Memory> = false;
    const recallClaims: Claims<RecallMemory> = false;
    expect([memoryClaims, recallClaims]).toEqual([false, false]);
  });
});
