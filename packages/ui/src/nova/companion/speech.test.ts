import { describe, expect, it } from 'vitest';
import { SPOKEN_MAX, forSpeech, sentences, spokenParts, spokenSummary } from './speech';

// Answers as real Claude wrote them on the practice company (master-plan/claude-live-run-4.md).
const RUNWAY =
  'Your cash lasts until November 2027, 13 months from now, on the Base forecast. Your current runway is 9.79 months: $736,461.49 in the bank ÷ an average Net Cash Burn of $75.2K.\n\nCosts fall 1.3% a month on Base.';

describe('Nova says money and percentages in words, and keeps the checked numbers', () => {
  it('money, with K, M and B, and below zero', () => {
    expect(forSpeech('Cash is $736K.')).toBe('Cash is 736 thousand dollars.');
    expect(forSpeech('Cash is $1.37M.')).toBe('Cash is 1.37 million dollars.');
    expect(forSpeech('Cash is $736,461.49.')).toBe('Cash is 736,461.49 dollars.');
    expect(forSpeech('Net change was -$12.4K.')).toBe('Net change was minus 12.4 thousand dollars.');
    expect(forSpeech('A $2B market')).toBe('A 2 billion dollars market');
  });

  it('percentages, above and below zero', () => {
    expect(forSpeech('MRR churn is 17.3%.')).toBe('MRR churn is 17.3 percent.');
    expect(forSpeech('Costs move −1.3% a month.')).toBe('Costs move minus 1.3 percent a month.');
  });

  it('drops markdown a person never reads aloud', () => {
    expect(forSpeech('**Base:** cash lasts\n- until [November 2027](/forecast)')).toBe(
      'Base: cash lasts until November 2027',
    );
  });
});

describe('sentences and the spoken summary', () => {
  it('a decimal or a paragraph break is handled right', () => {
    expect(sentences(RUNWAY)).toEqual([
      'Your cash lasts until November 2027, 13 months from now, on the Base forecast.',
      'Your current runway is 9.79 months: $736,461.49 in the bank ÷ an average Net Cash Burn of $75.2K.',
      'Costs fall 1.3% a month on Base.',
    ]);
    expect(sentences('Compare cases, e.g. Base and Best. Done.')).toEqual([
      'Compare cases, e.g. Base and Best.',
      'Done.',
    ]);
  });

  // Claude's drivers-1 answer, cut short: a numbered list once read "1." as the end of a sentence.
  it('a list: each item is a sentence, its number or dash is not read', () => {
    const list =
      'Your biggest customers by monthly recurring revenue (MRR), as of 19 November 2026:\n\n1. Forge Mobility: $3,500\n2. Juniper Bio: $3,500\n\n- **16.7% of your customers** (customer churn rate).';
    expect(sentences(list)).toEqual([
      'Your biggest customers by monthly recurring revenue (MRR), as of 19 November 2026:',
      'Forge Mobility: $3,500.',
      'Juniper Bio: $3,500.',
      '**16.7% of your customers** (customer churn rate).',
    ]);
    expect(spokenSummary(list)).toBe(
      'Your biggest customers by monthly recurring revenue (MRR), as of 19 November 2026: Forge Mobility: 3,500 dollars.',
    );
  });

  it('says the first two sentences when an answer arrives', () => {
    expect(spokenSummary(RUNWAY)).toBe(
      'Your cash lasts until November 2027, 13 months from now, on the Base forecast. Your current runway is 9.79 months: 736,461.49 dollars in the bank ÷ an average Net Cash Burn of 75.2 thousand dollars.',
    );
  });

  it('never passes the voice route’s limit', () => {
    const long = `${'Your cash is fine this month and the next one too. '.repeat(30)}`;
    expect(spokenSummary(long).length).toBeLessThanOrEqual(SPOKEN_MAX);
    const one = `Runway ${'and more '.repeat(120)}.`;
    expect(spokenSummary(one).length).toBeLessThanOrEqual(SPOKEN_MAX);
    expect(spokenSummary(one).endsWith('…')).toBe(true);
    for (const part of spokenParts(long)) expect(part.length).toBeLessThanOrEqual(SPOKEN_MAX);
  });

  it('the play button reads every sentence, in order, in as few lines as fit', () => {
    expect(spokenParts(RUNWAY)).toEqual([
      'Your cash lasts until November 2027, 13 months from now, on the Base forecast. Your current runway is 9.79 months: 736,461.49 dollars in the bank ÷ an average Net Cash Burn of 75.2 thousand dollars. Costs fall 1.3 percent a month on Base.',
    ]);
  });
});
