// S11.1.1 · The server passes S10's read API (`decisionReads`) as Nova's `WhatIfReads`. This test holds
// the two shapes together: if S10's reads change shape, this file stops type-checking. (A test may import
// `@stratiq/db/decisions`; Nova's own code may not: the import wall `ai-reads-saved-runs`.)
import { decisionReads, type DecisionKind } from '@stratiq/db/decisions';
import { describe, expect, it } from 'vitest';
import type { SavedDecisionKind, WhatIfReads } from './what-ifs';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

describe("S10's read API fits Nova's what-if reads", () => {
  it('decisionReads(db) is a WhatIfReads, and the decision kinds are the same list', () => {
    const fits = (db: Parameters<typeof decisionReads>[0]): WhatIfReads => decisionReads(db);
    const kinds: Same<DecisionKind, SavedDecisionKind> = true;
    expect(typeof fits).toBe('function');
    expect(kinds).toBe(true);
  });
});
