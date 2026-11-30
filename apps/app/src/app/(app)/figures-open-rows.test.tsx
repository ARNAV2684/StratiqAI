// S9 chunk E · Arnav's seam, 30 Nov 2026: "Every figure opens its rows": each clickable card and table figure on
// the pages names the right saved number. Every `data-drill` key on a page must be a row of the run, and the
// figures named below must be clickable.
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { findResult, practiceRun, type Scenario } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DrillProvider } from '@/components/nova/drill/drill';
import { RunProvider } from '@/components/nova/run-context';

vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const render = (node: ReactNode) =>
  renderToString(
    <RunProvider run={practiceRun}>
      <DrillProvider>{node}</DrillProvider>
    </RunProvider>,
  );

const keysOf = (html: string) =>
  [...html.matchAll(/data-drill="([^"]*)"/g)].map((m) => m[1]!.replace(/&amp;/g, '&'));

const pages: [string, () => ReactNode][] = [];
beforeAll(async () => {
  const [c, f, r, s] = await Promise.all([
    import('./command/command-center'),
    import('./forecast/cash-forecast'),
    import('./revenue/revenue'),
    import('./spending/spending'),
  ]);
  pages.push(
    ['Home', () => <c.CommandCenter />],
    ['Cash Forecast', () => <f.CashForecast />],
    ['Revenue', () => <r.Revenue />],
    ['Spending', () => <s.Spending />],
  );
}, 60_000);

describe('every figure opens its rows', () => {
  it('every clickable figure on Home, Cash Forecast, Revenue and Spending names a saved number of the run', () => {
    const unknown = pages.flatMap(([name, page]) =>
      keysOf(render(page()))
        .filter((k) => {
          const [metric, period, scenario] = k.split('|') as [string, string, Scenario];
          return !findResult(practiceRun, metric, period, scenario);
        })
        .map((k) => `${name}: ${k}`),
    );
    expect(unknown).toEqual([]);
  });

  it('the figures that matter most are clickable', () => {
    const on = (name: string) => new Set(keysOf(render(pages.find(([n]) => n === name)![1]())));
    expect([...on('Home')]).toEqual(
      expect.arrayContaining(['available_cash|as-of|', 'net_cash_burn|2026-10|', 'mrr|2026-10|']),
    );
    expect([...on('Cash Forecast')]).toEqual(
      expect.arrayContaining([
        'gross_burn|2026-10|',
        'forecast_ending_cash|2026-11|base',
        'available_cash|as-of|',
      ]),
    );
    expect([...on('Revenue')]).toEqual(
      expect.arrayContaining([
        'mrr|2026-10|',
        'churned_mrr|2026-11|',
        'mrr_by_plan:stripe:product:prod_PCGrowth00001|2026-10|',
      ]),
    );
    expect([...on('Spending')]).toEqual(
      expect.arrayContaining([
        'expense_by_vendor:qb:vendor:207|2026-10|',
        'expenses|2026-10|',
        'net_income|2026-10|',
      ]),
    );
  });
});
