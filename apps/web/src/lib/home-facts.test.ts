// The website's track record (23 Dec 2026; Arnav: "Go, build it"): the practice run's own saved cash calls (S8.8.1),
// looked up and shown as they are, never typed in by hand.
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { AS_OF, findResult, practiceRun, seriesOf } from '@stratiq/mock-run';
import { TrackRecordPanel, cents, monthLong } from '@stratiq/ui/nova';
import { describe, expect, it } from 'vitest';
import { homeFacts } from './home-facts';

const saved = (metric: string, period: string) => findResult(practiceRun, metric, period)!.value!;

describe('how long the money lasts, on the website (the review of 23 Dec 2026)', () => {
  it('uses the app’s words for each case, and never "never runs out"', () => {
    const { cases } = homeFacts();
    // answer key: Base runs out in October 2027, 12 months away; Worst in May 2027; Best turns positive.
    expect(cases.base.lastsWords).toBe('lasts 12 months if past growth continues (until October 2027)');
    expect(cases.worst.lastsWords).toBe('lasts 7 months (until May 2027)');
    expect(cases.best.lastsWords).toBe('lasts 24+ months (cash-flow positive by September 2027)');
  });

  it('no drawing or sample answer says money never runs out', async () => {
    const [{ LiveProduct }, { Chapters }] = await Promise.all([
      import('../components/home/live-product'),
      import('../components/home/chapters'),
    ]);
    const facts = homeFacts();
    const positive = { ...facts, cases: { ...facts.cases, base: facts.cases.best } };
    for (const f of [facts, positive])
      for (const piece of [LiveProduct, Chapters]) {
        const text = renderToString(createElement(piece, { facts: f })).replace(/<[^>]+>/g, ' ');
        expect(text).not.toMatch(/never runs? out|\bNever\s+runs?\b/i);
      }
  });
});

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
