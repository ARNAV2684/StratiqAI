// S9 chunk B · "Hide numbers" blurs the figures in a sentence and leaves its words and dates readable
// (Arnav, 30 Nov 2026: "Blurred, as shown": words and dates stay readable).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Figures } from './figures';

/** The figures the sentence marks, in order. */
const marked = (text: string) =>
  [...renderToString(<Figures text={text} />).matchAll(/<span class="num">([^<]*)<\/span>/g)].map(
    (m) => m[1],
  );

describe('Figures', () => {
  it('marks amounts, percentages and counts', () => {
    expect(marked('MRR is down from $20,800 to $17,200.')).toEqual(['$20,800', '$17,200']);
    expect(marked('Spending fell 2.5% in October; 9 days apart; −$3,600 so far')).toEqual([
      '2.5%',
      '9',
      '−$3,600',
    ]);
    expect(marked('A €1,800 bill and $793K in the bank')).toEqual(['€1,800', '$793K']);
  });

  it('leaves a comma after a figure outside it', () => {
    expect(marked('Two $6,000, then more')).toEqual(['$6,000']);
  });

  it('leaves dates readable', () => {
    expect(marked('Data as of 19 Nov 2026')).toEqual([]);
    expect(marked('Paid on 7 and 16 May 2026.')).toEqual([]);
    expect(marked('On the worst case it’s July 2027, on 3 October.')).toEqual([]);
  });

  it('leaves the plan’s own names readable', () => {
    expect(marked('until QuickBooks (S7) and Stripe (S6) are connected. V1 counts US dollars only.')).toEqual(
      [],
    );
  });

  it('keeps every word of the sentence', () => {
    expect(renderToString(<Figures text="We have $1.2M left" />).replace(/<[^>]+>/g, '')).toBe(
      'We have $1.2M left',
    );
  });
});
