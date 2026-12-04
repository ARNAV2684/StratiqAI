// S12.5.1 · The chat route hands `@stratiq/db/memories`' `decisionOutcomes(...).list` to Nova with S10's reads. This
// test holds the two shapes together: if the store's outcome changes shape, this file stops type-checking. (A test
// may import `@stratiq/db/memories`; Nova's own code may not: the import wall `ai-reads-saved-runs`.)
import { decisionOutcomes, type CashCheck, type DecisionOutcome } from '@stratiq/db/memories';
import { describe, expect, it } from 'vitest';
import type { SavedCashCheck, SavedOutcome } from './outcome';

describe('the store’s outcomes fit what Nova uses', () => {
  it('a DecisionOutcome is a SavedOutcome, and its list fits the read Nova is handed', () => {
    const outcome = (o: DecisionOutcome): SavedOutcome => o;
    const check = (c: CashCheck): SavedCashCheck => c;
    const read = (
      list: ReturnType<typeof decisionOutcomes>['list'],
    ): ((companyId: string, page?: { limit?: number }) => Promise<{ outcomes: SavedOutcome[] }>) => list;
    expect([typeof outcome, typeof check, typeof read]).toEqual(['function', 'function', 'function']);
  });
});
