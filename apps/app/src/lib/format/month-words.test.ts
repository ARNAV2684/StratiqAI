import { describe, expect, it } from 'vitest';
import { practiceRun } from '@stratiq/mock-run';
import { cancelledSentence, forMonth, lastsWholeForecast, lastsWords, outMonthWords } from './month-words';

describe('months in sentences (polish item 7)', () => {
  it('a closed month says "(full month)"; the month under way says "so far"', () => {
    expect(forMonth('2026-10', false)).toBe('in October 2026 (full month)');
    expect(forMonth('2026-11', true)).toBe('so far in November 2026');
  });

  it('names the practice company’s two cancellations with the month and year', () => {
    expect(cancelledSentence(practiceRun)).toBe('Two customers cancelled in November 2026');
  });
});

describe('the runway in words (fix, Arnav 5 Dec 2026: "More than 24 months")', () => {
  it('names the month when the case runs out', () => {
    expect(lastsWords(practiceRun, 'base')).toBe('lasts until November 2027');
    expect(lastsWholeForecast(practiceRun, 'base')).toBe(false);
  });

  it('says "more than 24 months", never "until —", when the case lasts the whole forecast', () => {
    const run = {
      ...practiceRun,
      results: [
        ...practiceRun.results.filter(
          (r) =>
            r.scenario !== 'base' ||
            (r.metric !== 'projected_runway_month' && !r.metric.startsWith('projected_runway_status:')),
        ),
        {
          ...practiceRun.results[0]!,
          metric: 'projected_runway_status:more_than_24_months',
          scenario: 'base',
          value: 1,
        },
      ],
    } as typeof practiceRun;
    expect(lastsWords(run, 'base')).toBe('lasts more than 24 months');
    expect(outMonthWords(run, 'base')).toBe('more than 24 months');
    expect(lastsWords(run, 'base')).not.toContain('—');
  });
});
