// The practice tour's track record (23 Dec 2026; Arnav: "Go, build it"): the run's own saved cash calls (S8.8.1), in
// the panel a real company sees. It was a hand-written list of run-out months that no forecast had ever called.
import { renderToString } from 'react-dom/server';
import { AS_OF, findResult, practiceRun, seriesOf } from '@stratiq/mock-run';
import { cents, monthLong } from '@stratiq/ui/nova';
import { describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { Memory } from './memory';
import { NO_DECISIONS, TRACK_TITLE } from './track-record';

vi.mock('next/navigation', () => ({
  usePathname: () => '/memory',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const words = () =>
  renderToString(
    <RunProvider run={practiceRun}>
      <Memory />
    </RunProvider>,
  )
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

const saved = (metric: string, period: string) => findResult(practiceRun, metric, period)!.value!;

describe('the track record on the practice tour', () => {
  it('shows the run’s own score', () => {
    const text = words();
    expect(text).toContain(TRACK_TITLE);
    expect(text).toContain(
      `Cash calls within 10%: ${saved('track_record_hits', AS_OF)} of ${saved('track_record_calls', AS_OF)}`,
    );
  });

  it('lists every saved call with what the bank then held', () => {
    const text = words();
    const calls = seriesOf(practiceRun, 'track_record_projected_cash');
    expect(calls).toHaveLength(saved('track_record_calls', AS_OF));
    for (const c of calls) {
      const held = cents(saved('track_record_actual_cash', c.period));
      const verdict = saved('track_record_hit', c.period) === 1 ? 'Yes' : 'No';
      expect(text).toContain(`${monthLong(c.period)} ${cents(c.value)} ${held} ${verdict}`);
    }
  });

  it('calls no run-out month, and promises no saved what-if: the tour saves nothing', () => {
    const text = words();
    expect(text).not.toContain('Runway calls');
    expect(text).not.toContain('money would run out');
    expect(text).not.toContain(NO_DECISIONS);
  });
});
