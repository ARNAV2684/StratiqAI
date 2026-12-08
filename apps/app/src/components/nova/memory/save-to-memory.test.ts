// "Save to memory" (Arnav, 8 Dec 2026): what the box starts with. Never longer than a memory may be, and a figure
// from one of Nova's answers always carries the day its numbers reach.
import { describe, expect, it } from 'vitest';
import { MEMORY_MAX, answerMemoryText, fitMemory } from './save-to-memory';

describe('what the box starts with', () => {
  it('short words stay as they are; long ones are cut at a word', () => {
    expect(fitMemory('  We hire in March ')).toBe('We hire in March');
    const long = fitMemory('word '.repeat(400));
    expect(long.length).toBeLessThanOrEqual(MEMORY_MAX);
    expect(long.endsWith('word…')).toBe(true);
  });

  it('an answer: its first paragraph, without bold marks, with the day its numbers reach', () => {
    expect(
      answerMemoryText({ text: 'MRR is **$17,200**.\n\nTwo customers left.', dataAsOf: '2026-11-19' }),
    ).toBe('MRR is $17,200. (numbers as of Thu, 19 Nov 2026)');
  });

  it('an answer with no number, or no date, adds none', () => {
    expect(answerMemoryText({ text: 'Two customers left.', dataAsOf: '2026-11-19' })).toBe(
      'Two customers left.',
    );
    expect(answerMemoryText({ text: 'MRR is $17,200.', dataAsOf: null })).toBe('MRR is $17,200.');
  });

  it('a very long answer still fits, date included', () => {
    const t = answerMemoryText({ text: `$1 ${'word '.repeat(400)}`, dataAsOf: '2026-11-19' });
    expect(t.length).toBeLessThanOrEqual(MEMORY_MAX);
    expect(t.endsWith('(numbers as of Thu, 19 Nov 2026)')).toBe(true);
  });
});
