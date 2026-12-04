import { describe, expect, it } from 'vitest';
import { practiceRun } from '@stratiq/mock-run';
import { cancelledSentence, forMonth } from './month-words';

describe('months in sentences (polish item 7)', () => {
  it('a closed month says "(full month)"; the month under way says "so far"', () => {
    expect(forMonth('2026-10', false)).toBe('in October 2026 (full month)');
    expect(forMonth('2026-11', true)).toBe('so far in November 2026');
  });

  it('names the practice company’s two cancellations with the month and year', () => {
    expect(cancelledSentence(practiceRun)).toBe('Two customers cancelled in November 2026');
  });
});
