// S9 chunk A · Every page opens on real numbers (Arnav, 30 Nov 2026: the seam "Every page opens on real
// numbers"): each page renders on a real company's run without crashing, shows "Not ready yet" where the
// run has no facts (S8.8 arrives in chunk G), and never shows a practice fact. The practice run's facts
// are the independent source: every name and title in them must stay off the page.
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { emptyFacts } from '@/lib/run/company-run';

vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

/** A real company's run: the practice company's result rows (real-shaped numbers), no facts, not a mock. */
const real: SavedRun = {
  meta: { ...practiceRun.meta, run_id: 'run-7', trigger: 'nightly', is_mock: false, input_hash: '' },
  company: {
    ...practiceRun.company,
    company_id: 'c-acme',
    name: 'Acme, Inc.',
    is_test_company: false,
    covered_from: '',
  },
  results: practiceRun.results,
  facts: emptyFacts(),
};

/**
 * Words that only the practice facts hold: insight movers, payments that landed, actions, memories. A name
 * the result rows also carry (a customer in `mrr_by_customer`) may show, since this run's rows are real-shaped.
 */
const labels = new Set(practiceRun.results.map((r) => r.label));
const PRACTICE_ONLY = [
  ...practiceRun.facts.actions.map((a) => a.title),
  ...practiceRun.facts.landed.map((l) => l.name),
  ...practiceRun.facts.memories.map((m) => m.decision),
  ...practiceRun.facts.insights.flatMap((i) => i.movers.map((m) => m.name)),
  ...practiceRun.facts.ai_cloud_spend.map((v) => v.vendor),
  'Sample company data',
].filter((w) => !labels.has(w));

const render = (run: SavedRun, node: ReactNode) =>
  renderToString(<RunProvider run={run}>{node}</RunProvider>);

// The pages, loaded once (they are client components that read the run with useRun()).
const pages: [string, () => ReactNode][] = [];
beforeAll(async () => {
  const [c, f, h, r, s, a, l, m, b, v, n] = await Promise.all([
    import('./command/command-center'),
    import('./forecast/cash-forecast'),
    import('./health-check/health-check'),
    import('./revenue/revenue'),
    import('./spending/spending'),
    import('./alerts/alerts'),
    import('./lab/decision-lab'),
    import('./memory/memory'),
    import('./report/board-report'),
    import('./visuals/visual-lab'),
    import('./connections/connections'),
  ]);
  pages.push(
    ['Command Center', () => <c.CommandCenter />],
    ['Cash Forecast', () => <f.CashForecast />],
    ['Health Check', () => <h.HealthCheck />],
    ['Revenue', () => <r.Revenue />],
    ['Spending', () => <s.Spending />],
    ['Alerts', () => <a.Alerts />],
    ['Decision Lab', () => <l.DecisionLab />],
    ['Memory', () => <m.Memory />],
    ['Board Report', () => <b.BoardReport />],
    ['Visual Lab', () => <v.VisualLab />],
    ['Connections', () => <n.Connections />],
  );
}, 60_000);

describe('every page on a real company run', () => {
  it('the practice tour still renders every page (the baseline)', () => {
    for (const [name, page] of pages) expect(() => render(practiceRun, page()), name).not.toThrow();
  });

  /** Each page's HTML on the real run, or the error it crashed with. */
  const onReal = () =>
    pages.map(([name, page]) => {
      try {
        return { name, html: render(real, page()), error: null };
      } catch (e) {
        return { name, html: '', error: (e as Error).message };
      }
    });

  it('every page renders without crashing', () => {
    expect(
      onReal()
        .filter((p) => p.error)
        .map((p) => `${p.name}: ${p.error}`),
    ).toEqual([]);
  });

  it('no page shows anything from the practice facts', () => {
    const leaks = onReal().flatMap((p) =>
      PRACTICE_ONLY.filter((w) => p.html.includes(w)).map((w) => `${p.name}: ${w}`),
    );
    expect(leaks).toEqual([]);
  });

  it('pages built on facts say "Not ready yet" instead', () => {
    // Connections reads only connection rows, no facts. Cash Forecast's last fact (the danger line) is a saved
    // row since S10 E0 (`runway_danger_cash`), so a real run has nothing there that isn't ready. The Decision
    // Lab works on any saved run since S10 chunk E: its what-ifs are trial runs, not practice facts.
    // The Memory page's track record reads its own door since S12 chunk E, so nothing there waits for run facts.
    // The redesign, step 7: Health Check's checks, the investor update (saved rows) and Alerts (the checks' own
    // list, tested below) are live, so "Coming soon" is gone from the app.
    const plain = [
      'Connections',
      'Cash Forecast',
      'Decision Lab',
      'Memory',
      'Health Check',
      'Alerts',
      'Board Report',
      // Step 8: worked out from the saved rows.
      'Visual Lab',
    ];
    const silent = onReal().filter((p) => !plain.includes(p.name) && !p.html.includes('Not ready yet'));
    expect(silent.map((p) => p.name)).toEqual([]);
    expect(
      onReal()
        .filter((p) => p.html.includes('Coming soon'))
        .map((p) => p.name),
    ).toEqual([]);
  });

  const page = (name: string, run: SavedRun) =>
    render(run, pages.find(([n]) => n === name)![1]())
      .replace(/<!-- -->/g, '')
      .replace(/<[^>]+>/g, '');

  it('Alerts never says all is well when the list couldn’t be read', () => {
    expect(page('Alerts', real)).toContain('couldn’t be read just now');
    expect(page('Alerts', real)).not.toContain('Nothing needs you');
    expect(page('Command Center', real)).not.toContain('Nothing needs you');
  });

  it('Alerts lists what the checks found, and only then says nothing needs you', () => {
    const found: SavedRun = {
      ...real,
      facts: {
        ...real.facts,
        alerts: [
          {
            id: 'i1',
            rule: 'connection_broken',
            priority: 'high',
            title: "Stripe isn't connected",
            message: "Stripe isn't connected any more, so your numbers stop updating.",
            fix: 'Reconnect Stripe on the Connections page.',
            view: { kind: 'page', page: 'connections' },
          },
        ],
      },
    };
    for (const name of ['Alerts', 'Command Center'])
      expect(page(name, found), name).toContain('Stripe isn&#x27;t connected');
    expect(page('Alerts', found)).toContain('Open Connections');
    expect(page('Alerts', found)).toContain('1thing needs you');
    const quiet: SavedRun = { ...real, facts: { ...real.facts, alerts: [] } };
    // The practice rows hold a look-alike payment and records in euros, so it isn't all clear.
    expect(page('Alerts', quiet)).toContain('Nothing new needs you.');
  });

  it('the investor update is drafted from a real run’s saved rows', () => {
    const t = page('Board Report', real);
    expect(t).toContain('October 2026 investor update');
    expect(t).toContain('$20,800');
    expect(t).not.toContain('sample company data');
  });
});

// S9 chunk D · Arnav's seam, 30 Nov 2026: "No practice months on a real company". A company whose data is five
// months later than the practice run's sees its own months in Revenue's and Spending's tables, never the
// practice months October and November 2026.
describe('the rooms on a real company’s own months', () => {
  const shift = (p: string) => {
    if (!/^\d{4}-\d{2}$/.test(p)) return p;
    const [y, m] = p.split('-').map(Number) as [number, number];
    const i = y * 12 + (m - 1) + 5;
    return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
  };
  const later: SavedRun = {
    ...real,
    company: { ...real.company, data_as_of: '2027-04-19' },
    results: real.results.map((r) => ({ ...r, period: shift(r.period) })),
  };

  it('Revenue’s tables name March 2027 and April 2027 so far', async () => {
    const { Revenue } = await import('./revenue/revenue');
    // "MRR compared" (8 Dec 2026) lists every saved month to pick from; the rest of the page names its own months.
    const html = render(later, <Revenue />)
      .replaceAll('<!-- -->', '')
      .replace(/<select.*?<\/select>/gs, '');
    expect(html).toContain('March 2027');
    expect(html).toContain('April 2027 so far');
    expect(html).not.toContain('October 2026');
    expect(html).not.toContain('November 2026 so far');
  });

  it('Spending’s top vendors are for March 2027', async () => {
    const { Spending } = await import('./spending/spending');
    const html = render(later, <Spending />).replaceAll('<!-- -->', '');
    expect(html).toContain('The biggest vendors in March 2027');
    expect(html).not.toContain('October 2026');
  });
});
