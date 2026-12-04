// S12.8.3 · The track-record panel on a real company's Memory page: the run's own "hits of calls", each cash call
// as saved, each saved what-if against what happened, plain words when there's nothing yet. Formatting only.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dayLong } from '@stratiq/ui/nova';
import type { TrackRecordView } from '@/lib/memory/track-record';
import { NO_CALLS, NO_DECISIONS, TRACK_TITLE, TrackRecord, TrackRecordBody } from './track-record';

const words = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;”])/g, '$1')
    .replace(/“\s+/g, '“');

const VIEW: TrackRecordView = {
  asOf: '2026-10-31',
  calls: 7,
  hits: 5,
  items: [
    { month: '2026-07', projectedCents: 40_000_00, actualCents: 30_000_00, hit: false },
    { month: '2026-06', projectedCents: 50_000_00, actualCents: 52_000_00, hit: true },
    { month: '2026-05', projectedCents: null, actualCents: null, hit: null },
  ],
  decisions: [
    {
      decisionEventId: 'd2',
      savedOn: '2026-05-03',
      reason: 'Hire two engineers to ship v2',
      check: { month: '2026-10', predictedCents: 41_250_000_00, actualCents: 40_100_000_00, close: true },
    },
    { decisionEventId: 'd1', savedOn: '2026-10-20', reason: 'Raise prices by a tenth', check: null },
  ],
};

describe('the track-record panel (S12.8.3)', () => {
  it('leads with the run’s own count, then each call as saved', () => {
    const text = words(renderToString(<TrackRecordBody view={VIEW} />));
    expect(text).toContain('Cash calls within 10%: 5 of 7');
    expect(text).toContain('July 2026 $40,000 $30,000 No');
    expect(text).toContain('June 2026 $50,000 $52,000 Yes');
    expect(text).toContain('May 2026 — — Not known');
  });

  it('shows each saved what-if against what happened, or that it’s too early', () => {
    const text = words(renderToString(<TrackRecordBody view={VIEW} />));
    expect(text).toContain('Your decisions: what Nova said and what happened');
    expect(text).toContain('“Hire two engineers to ship v2” Close to the call');
    expect(text).toContain(`Saved on ${dayLong('2026-05-03')}`);
    expect(text).toContain(
      'Nova said $41,250,000 at the end of October 2026; the bank held $40,100,000, close to Nova’s call.',
    );
    expect(text).toContain('“Raise prices by a tenth” Too early to tell');
  });

  it('says plainly when there is nothing yet, with no count', () => {
    const text = words(
      renderToString(<TrackRecordBody view={{ ...VIEW, calls: 0, hits: 0, items: [], decisions: [] }} />),
    );
    expect(text).not.toContain('Cash calls within 10%');
    expect(text).toContain(NO_CALLS);
    expect(text).toContain(NO_DECISIONS);
  });

  it('starts loading under its heading', () => {
    const text = words(renderToString(<TrackRecord />));
    expect(text).toContain(TRACK_TITLE);
    expect(text).toContain('Loading…');
  });
});
