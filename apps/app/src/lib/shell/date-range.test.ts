// S9 chunk B · The date range stays in the link (Arnav, 30 Nov 2026: the seam "Date range stays in the
// link"). Every expected value is a literal written here from Arnav's choices (top bar, five choices,
// whole months only, "Compare to previous period" beside it), never recomputed.
import { describe, expect, it } from 'vitest';
import { DATE_RANGES, parseView, rangeMonths, viewQuery, withView } from './date-range';

const q = (s: string) => new URLSearchParams(s);

describe('the date range and compare, read from the link', () => {
  it('a link without them is the default view: last 12 months, no compare', () => {
    expect(parseView(q(''))).toEqual({ range: '12m', compare: false });
  });

  it('a link with them gives the same view back', () => {
    expect(parseView(q('range=3m&compare=1'))).toEqual({ range: '3m', compare: true });
    expect(parseView(q('range=ytd'))).toEqual({ range: 'ytd', compare: false });
    expect(parseView(q('range=all&compare=1'))).toEqual({ range: 'all', compare: true });
  });

  it('a link with an unknown choice falls back to the default, never an error', () => {
    expect(parseView(q('range=30d&compare=yes'))).toEqual({ range: '12m', compare: false });
  });

  it('offers exactly the five choices, in order, with the words founders know', () => {
    expect(DATE_RANGES.map((r) => [r.id, r.label])).toEqual([
      ['3m', 'Last 3 months'],
      ['6m', 'Last 6 months'],
      ['12m', 'Last 12 months'],
      ['ytd', 'Year to date'],
      ['all', 'All (24 months)'],
    ]);
  });
});

describe('the date range and compare, written to the link', () => {
  it('the default view adds nothing to the link', () => {
    expect(viewQuery({ range: '12m', compare: false })).toBe('');
  });

  it('a chosen view is written so that reading it back gives the same view', () => {
    expect(viewQuery({ range: '6m', compare: true })).toBe('range=6m&compare=1');
    expect(viewQuery({ range: '12m', compare: true })).toBe('compare=1');
    expect(parseView(q(viewQuery({ range: 'ytd', compare: true })))).toEqual({ range: 'ytd', compare: true });
  });

  it('moving to another page keeps the view, and only the view', () => {
    expect(withView('/revenue', q('range=3m&compare=1&quickbooks=connected'))).toBe(
      '/revenue?range=3m&compare=1',
    );
    expect(withView('/design/app/spending', q('range=all'))).toBe('/design/app/spending?range=all');
    expect(withView('/forecast', q(''))).toBe('/forecast');
  });
});

describe('the months each choice covers (whole months only)', () => {
  // The practice run's data is as of 19 Nov 2026, so October 2026 is the last complete month.
  it('last 12 months, and the 12 before them to compare', () => {
    expect(rangeMonths('12m', '2026-11-19')).toEqual({
      from: '2025-11',
      to: '2026-10',
      months: 12,
      previous: { from: '2024-11', to: '2025-10' },
    });
  });

  it('last 3 and last 6 months', () => {
    expect(rangeMonths('3m', '2026-11-19')).toEqual({
      from: '2026-08',
      to: '2026-10',
      months: 3,
      previous: { from: '2026-05', to: '2026-07' },
    });
    expect(rangeMonths('6m', '2026-11-19')).toEqual({
      from: '2026-05',
      to: '2026-10',
      months: 6,
      previous: { from: '2025-11', to: '2026-04' },
    });
  });

  // Arnav, 30 Nov 2026: "Same months last year" for year to date.
  it('year to date runs from January to the last complete month; compare is the same months last year', () => {
    expect(rangeMonths('ytd', '2026-11-19')).toEqual({
      from: '2026-01',
      to: '2026-10',
      months: 10,
      previous: { from: '2025-01', to: '2025-10' },
    });
  });

  it('all is the 24 months the books cover', () => {
    expect(rangeMonths('all', '2026-11-19')).toEqual({
      from: '2024-11',
      to: '2026-10',
      months: 24,
      previous: { from: '2022-11', to: '2024-10' },
    });
  });

  it('a month counts once its last day is in the data', () => {
    expect(rangeMonths('3m', '2026-10-31').to).toBe('2026-10');
    expect(rangeMonths('3m', '2026-10-30').to).toBe('2026-09');
  });

  it('early in January, year to date is the whole of the year just finished', () => {
    expect(rangeMonths('ytd', '2027-01-05')).toEqual({
      from: '2026-01',
      to: '2026-12',
      months: 12,
      previous: { from: '2025-01', to: '2025-12' },
    });
  });
});
