// The review of 23 Dec 2026, item 13: Health Check shows the books' own growth, and says when the forecast held
// it back.
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { HealthCheck } from './health-check';

vi.mock('next/navigation', () => ({
  usePathname: () => '/health-check',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const text = (run: SavedRun) =>
  renderToString(
    <RunProvider run={run}>
      <HealthCheck />
    </RunProvider>,
  ).replace(/<[^>]+>/g, '');

describe('Health Check, a capped growth rate', () => {
  it('says what the forecast used, only when a cap was reached', () => {
    expect(text(practiceRun)).not.toContain('The forecast caps growth');
    const fast: SavedRun = {
      ...practiceRun,
      results: practiceRun.results.map((r) =>
        r.scenario === 'base' && r.metric === 'forecast_revenue_rate_used' ? { ...r, value: 40_000 } : r,
      ),
    };
    expect(text(fast)).toContain('The forecast caps growth: revenue +4% a month (capped from +4.60%).');
  });
});
