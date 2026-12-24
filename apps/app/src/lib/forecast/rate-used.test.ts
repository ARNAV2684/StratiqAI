// The review of 23 Dec 2026, item 13: "show the actual growth rate used, and say when it was capped". The
// expected words are the plan's (chunk C, task C4); the caps are rules.md section 11: 20%, then 10% from month 13.
import { AS_OF, practiceRun, seriesOf, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { cappedNote, rateUsedWords } from './rate-used';

/** The practice run with one Base rate, and what the engine saved for months 1–12 and 13–24. */
const withRate = (kind: 'revenue' | 'cost', raw: number, first: number, later: number): SavedRun => {
  const from13 = seriesOf(practiceRun, 'forecast_ending_cash', 'base')[12]!.period;
  return {
    ...practiceRun,
    results: practiceRun.results.map((r) =>
      r.scenario !== 'base'
        ? r
        : r.metric === `growth_${kind}_raw`
          ? { ...r, value: raw }
          : r.metric === `forecast_${kind}_rate_used`
            ? { ...r, value: r.period < from13 ? first : later }
            : r,
    ),
  };
};
const words = (raw: number, first: number, later: number) =>
  rateUsedWords(withRate('revenue', raw, first, later), 'base', 'revenue', 1);

describe('the growth rate the forecast used', () => {
  it('says what a rate over the first cap was capped from', () => {
    expect(words(775_000, 200_000, 100_000)).toBe('20% (capped from 77.5%), then 10% from month 13');
    expect(words(-300_000, -200_000, -100_000)).toBe('−20% (capped from −30%), then −10% from month 13');
  });

  it('says a rate between the caps is held back only from month 13', () => {
    expect(words(150_000, 150_000, 100_000)).toBe('15%, then 10% from month 13 (capped from 15%)');
  });

  it('is just the rate when neither cap touched it, in the founder’s decimal places', () => {
    expect(words(46_000, 46_000, 46_000)).toBe('4.6%');
    expect(rateUsedWords(practiceRun, 'base', 'revenue', 2)).toBe('4.60%');
  });

  it('says one cap once when it is the same for both years', () => {
    expect(words(300_000, 200_000, 200_000)).toBe('20% (capped from 30%)');
  });

  it('is a dash when nothing is saved, and the raw rate when an older run has no used rate', () => {
    const none = { ...practiceRun, results: practiceRun.results.filter((r) => r.period !== AS_OF) };
    expect(rateUsedWords(none, 'base', 'revenue', 1)).toBe('—');
    const older = {
      ...practiceRun,
      results: practiceRun.results.filter((r) => !r.metric.endsWith('_rate_used')),
    };
    expect(rateUsedWords(older, 'worst', 'cost', 2)).toBe('10.47%');
  });
});

describe('the note under a rate that was capped', () => {
  it('names only the side that was capped', () => {
    expect(cappedNote(practiceRun, 'base', 2)).toBeNull();
    expect(cappedNote(practiceRun, 'worst', 2)).toBe(
      'The forecast caps growth: spending +10.47% a month, then +10% from month 13 (capped from +10.47%).',
    );
    expect(cappedNote(withRate('revenue', 775_000, 200_000, 100_000), 'base', 1)).toBe(
      'The forecast caps growth: revenue +20% a month (capped from +77.5%), then +10% from month 13.',
    );
  });
});
