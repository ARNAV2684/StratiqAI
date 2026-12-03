// S12.2.1 · No drift: the capture job keeps its own copies of Nova's kind guess and word overlap (so jobs needs
// no new dependency). This test holds the two together on a table of sample sentences (coordinator's
// condition, 4 Dec 2026).
import { memoryKindFor, wordOverlap } from '@stratiq/ai';
import { captureKindFor, captureOverlap } from '@stratiq/jobs';
import { describe, expect, it } from 'vitest';

const SENTENCES = [
  'We plan to hire two engineers in March',
  'we will raise a seed round next quarter',
  'We expect churn to stay low this year',
  'Revenue should probably hold through June',
  'I prefer answers in weeks, not months',
  'Always show me runway first',
  'Please use the base case',
  'We sell annual plans only',
  'Our biggest customer renews in June',
  'We charge $49 a month for the starter plan',
  'Our office is in Berlin',
  '',
];

const PAIRS: [string, string][] = [
  ['We plan to hire two engineers in March', 'Hiring plan: two engineers'],
  ['we sell annual plans only', 'We sell annual plans only'],
  ['the office move', 'We plan to open an office in Berlin'],
  ['Our price goes up to $59', 'We charge $49 a month'],
  ['the', 'anything at all'],
  ['', 'empty'],
];

describe('the capture job’s copies agree with Nova’s', () => {
  it.each(SENTENCES)('the kind of "%s"', (s) => {
    expect(captureKindFor(s)).toBe(memoryKindFor(s));
  });

  it.each(PAIRS)('the overlap of "%s" with "%s"', (a, b) => {
    expect(captureOverlap(a, b)).toBe(wordOverlap(a, b));
  });
});
