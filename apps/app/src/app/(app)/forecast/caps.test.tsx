// @vitest-environment jsdom
// The review of 23 Dec 2026, item 13, on the page: Fernhollow's Worst case has costs growing 10.47% a month
// (answer key: growth_cost_raw worst 104706), so months 13–24 are held at 10% and say so.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { CashForecast } from './cash-forecast';

vi.mock('next/navigation', () => ({
  usePathname: () => '/forecast',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = (run: SavedRun, c: 'Base' | 'Worst') => {
  const { container } = render(
    <RunProvider run={run}>
      <CashForecast />
    </RunProvider>,
  );
  const picker = screen.getByRole('radiogroup', { name: 'Forecast case' });
  fireEvent.click(within(picker).getByRole('radio', { name: c }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all months' }));
  const table = screen.getByRole('region', { name: 'Month by month' });
  return { container, rows: within(table).getAllByRole('row').slice(1) };
};
const marks = (rows: HTMLElement[]) =>
  rows.map((r) => /(money in|money out|both) capped/.exec(r.textContent ?? '')?.[0] ?? null);

describe('Cash Forecast, the rate used', () => {
  it('marks months 13–24 of Worst "money out capped", and no month of Base', () => {
    expect(marks(open(practiceRun, 'Worst').rows)).toEqual([
      ...Array(12).fill(null),
      ...Array(12).fill('money out capped'),
    ]);
    cleanup();
    expect(marks(open(practiceRun, 'Base').rows)).toEqual(Array(24).fill(null));
  });

  it('says "both capped" and "money in capped" when that is what happened', () => {
    const flag = (metrics: string[]): SavedRun => ({
      ...practiceRun,
      results: practiceRun.results.map((r) => (metrics.includes(r.metric) ? { ...r, value: 1 } : r)),
    });
    const both = flag(['forecast_revenue_capped', 'forecast_cost_capped']);
    expect(marks(open(both, 'Base').rows)[0]).toBe('both capped');
    cleanup();
    expect(marks(open(flag(['forecast_revenue_capped']), 'Base').rows)[0]).toBe('money in capped');
  });

  it('gives the rate used beside "Money out moves, a month"', () => {
    const { container } = open(practiceRun, 'Worst');
    expect(container.querySelector('dl.facts')!.textContent).toContain(
      '10.47%, then 10% from month 13 (capped from 10.47%)',
    );
  });
});
