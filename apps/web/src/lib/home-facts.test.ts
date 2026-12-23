// The website's track record (23 Dec 2026; Arnav: "Go, build it"): the practice run's own saved cash calls (S8.8.1),
// looked up and shown as they are, never typed in by hand.
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { AS_OF, findResult, practiceRun, seriesOf } from '@stratiq/mock-run';
import { TrackRecordPanel, cents, monthLong } from '@stratiq/ui/nova';
import { describe, expect, it } from 'vitest';
import { homeFacts } from './home-facts';

const saved = (metric: string, period: string) => findResult(practiceRun, metric, period)!.value!;

describe('the track record on the website', () => {
  it('is the run’s saved score and calls, newest first', () => {
    const { track } = homeFacts();
    expect([track.hits, track.calls]).toEqual([
      saved('track_record_hits', AS_OF),
      saved('track_record_calls', AS_OF),
    ]);
    expect(track.items.map((c) => c.month)).toEqual(
      seriesOf(practiceRun, 'track_record_hit')
        .map((r) => r.period)
        .reverse(),
    );
    expect(track.items).toHaveLength(track.calls!);
  });

  it('reads as cash calls within 10%, each beside what the bank then held', () => {
    const { track } = homeFacts();
    const text = renderToString(createElement(TrackRecordPanel, { record: track }))
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');
    expect(text).toContain(`Cash calls within 10%: ${track.hits} of ${track.calls}`);
    expect(text).toContain('Nova went back to the end of each past month');
    expect(text).not.toContain('run out');
    for (const { period, value } of seriesOf(practiceRun, 'track_record_projected_cash')) {
      const held = cents(saved('track_record_actual_cash', period));
      const verdict = saved('track_record_hit', period) === 1 ? 'Yes' : 'No';
      expect(text).toContain(`${monthLong(period)} ${cents(value)} ${held} ${verdict}`);
    }
  });
});
