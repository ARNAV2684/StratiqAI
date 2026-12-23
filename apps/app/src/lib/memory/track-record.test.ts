// S12.8.3, S12.8.2 · The track record's shape: saved rows picked out by metric and month, never counted; the
// headline is the run's own counts; a saved what-if's newest closed month in fixed words.
import { describe, expect, it } from 'vitest';
import {
  CALLS_SHOWN,
  TOO_EARLY_WORDS,
  outcomeInWords,
  outcomeView,
  trackCallsFrom,
  trackLine,
  verdictWords,
} from './track-record';

const row = (metric: string, period: string, value: number | null) => ({ metric, period, value });

describe('the cash calls (S8.8.1 rows)', () => {
  it('pairs each month’s call, newest first, and takes the counts as the run saved them', () => {
    const view = trackCallsFrom([
      row('track_record_calls', 'as-of', 2),
      row('track_record_hits', 'as-of', 1),
      row('track_record_projected_cash', '2026-06', 50_000_00),
      row('track_record_actual_cash', '2026-06', 52_000_00),
      row('track_record_hit', '2026-06', 1),
      row('track_record_projected_cash', '2026-07', 40_000_00),
      row('track_record_actual_cash', '2026-07', 30_000_00),
      row('track_record_hit', '2026-07', 0),
    ]);
    expect(view.calls).toBe(2);
    expect(view.hits).toBe(1);
    expect(view.items).toEqual([
      { month: '2026-07', projectedCents: 40_000_00, actualCents: 30_000_00, hit: false },
      { month: '2026-06', projectedCents: 50_000_00, actualCents: 52_000_00, hit: true },
    ]);
  });

  it('never counts: with no saved counts the headline is unknown, whatever the rows', () => {
    const view = trackCallsFrom([row('track_record_hit', '2026-06', 1)]);
    expect(view.calls).toBeNull();
    expect(view.hits).toBeNull();
    expect(view.items).toEqual([{ month: '2026-06', projectedCents: null, actualCents: null, hit: true }]);
  });

  it('shows the newest calls only, and keeps a missing number missing', () => {
    const months = Array.from({ length: CALLS_SHOWN + 3 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`)
      .slice(0, 12)
      .concat(['2026-01', '2026-02', '2026-03']);
    const view = trackCallsFrom(months.map((m) => row('track_record_hit', m, null)));
    expect(view.items).toHaveLength(CALLS_SHOWN);
    expect(view.items[0]!.month).toBe('2026-03');
    expect(view.items.every((c) => c.hit === null)).toBe(true);
  });

  it('lists every call when asked to', () => {
    const months = Array.from(
      { length: 16 },
      (_, i) => `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
    );
    const view = trackCallsFrom(
      months.map((m) => row('track_record_hit', m, 1)),
      Infinity,
    );
    expect(view.items.map((c) => c.month)).toEqual([...months].reverse());
  });

  it('says the score out loud, and says nothing when the run saved none', () => {
    expect(trackLine({ calls: 16, hits: 15 })).toBe(
      "And here's how often I was right. My cash calls, three months ahead, landed within 10% 15 times out of 16.",
    );
    expect(trackLine({ calls: null, hits: null })).toBeNull();
    expect(trackLine({ calls: 0, hits: 0 })).toBeNull();
  });

  it('gives nothing for a run without a track record', () => {
    expect(trackCallsFrom([])).toEqual({ calls: null, hits: null, items: [] });
  });
});

describe('a saved what-if’s outcome (S12.8.2)', () => {
  const check = { month: '2026-10', predictedCents: 41_250_000_00, actualCents: 40_100_000_00, close: true };

  it('takes the newest closed month, or none while it’s too early', () => {
    const o = {
      decisionEventId: 'd1',
      occurredAt: '2026-05-03T10:00:00Z',
      reason: 'Hire two engineers',
      checks: [{ ...check, month: '2026-09' }, check],
    };
    expect(outcomeView(o)).toEqual({
      decisionEventId: 'd1',
      savedOn: '2026-05-03',
      reason: 'Hire two engineers',
      check,
    });
    expect(outcomeView({ ...o, checks: [] }).check).toBeNull();
  });

  it('says it in words, the verdict without a number', () => {
    expect(outcomeInWords(check)).toBe(
      'Nova said $41,250,000 at the end of October 2026; the bank held $40,100,000, close to Nova’s call.',
    );
    expect(outcomeInWords(null)).toBe(TOO_EARLY_WORDS);
    expect(verdictWords({ ...check, close: false })).toBe('below Nova’s call');
    expect(verdictWords({ ...check, close: false, actualCents: 50_000_000_00 })).toBe('above Nova’s call');
    for (const w of [verdictWords(check), TOO_EARLY_WORDS]) expect(w).not.toMatch(/\d/);
  });
});
