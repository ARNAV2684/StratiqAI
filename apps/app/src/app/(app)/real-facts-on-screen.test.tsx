// S9 piece G · Real facts match the run (Arnav, 2 Dec 2026: the seam "Real facts match the run"). On a real
// company's run: the insights and AI and cloud spend are the engine's saved rows, the honest tags follow the read
// API's rule, and Home and Spending show the real trust line, "since yesterday", "just landed" and "none found",
// never the practice tour's made-up facts. Expected words and figures are written out by hand.
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { practiceRun, statusKey, type RunFacts, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { emptyFacts } from '@/lib/run/company-run';
import { insightsFrom, aiCloudSpendFrom } from '@stratiq/db/engine-runs';
import { CommandCenter } from './command/command-center';
import { Spending } from './spending/spending';

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

/** A real company's run: the practice company's saved rows (insight rows included), not its mock facts. */
const realRows = practiceRun.results.map((r) => ({ ...r, label: r.label ?? '' }));
const realFacts = (more: Partial<RunFacts> = {}): RunFacts => ({
  ...emptyFacts(),
  insights: insightsFrom(realRows as never) as RunFacts['insights'],
  ai_cloud_spend: aiCloudSpendFrom(realRows as never),
  ...more,
});
const real = (facts: RunFacts): SavedRun => ({
  meta: { ...practiceRun.meta, run_id: 'run-7', trigger: 'nightly', is_mock: false, input_hash: '' },
  company: { ...practiceRun.company, company_id: 'c-acme', name: 'Acme, Inc.', is_test_company: false },
  results: practiceRun.results,
  facts,
});

const text = (run: SavedRun, node: ReactNode) =>
  renderToString(<RunProvider run={run}>{node}</RunProvider>)
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/ ([.,])/g, '$1');

/** The practice tour's made-up facts; a name the saved rows also carry (a real customer or vendor) may show. */
const labels = new Set(practiceRun.results.map((r) => r.label));
const PRACTICE_ONLY = [
  ...practiceRun.facts.landed.map((l) => l.name),
  ...practiceRun.facts.ai_cloud_spend.map((v) => v.vendor),
  'checks passed',
  'need you',
].filter((w) => !labels.has(w));

describe('the saved facts on a real run', () => {
  it('the insights are the engine’s saved rows: totals, change and movers as saved', () => {
    const [spending, revenue] = realFacts().insights;
    expect(spending).toMatchObject({ area: 'spending', period: '2026-10', previous_period: '2026-09' });
    // The engine saved the movers' ranks (practice-run.generated.ts: insight_spending_mover_rank:*).
    expect(spending!.movers.map((m) => m.name)).toEqual([
      'Cedar & Pine Legal',
      'Pixel & Pine Design',
      'Northgate Contracting',
      'Skyway Travel',
    ]);
    expect(spending!.movers[2]).toMatchObject({ kind: 'vendor', change: 97700 });
    expect(revenue).toMatchObject({ area: 'revenue', period: '2026-11', in_flight: true });
  });

  it('the practice company’s one hosting vendor is cloud spend (rules 2026.12.06-1: "hosting" counts)', () => {
    expect(realFacts().ai_cloud_spend.map((v) => [v.vendor, v.group])).toEqual([
      ['Cloudharbor Hosting', 'cloud'],
    ]);
  });
});

describe('Home on a real run', () => {
  const facts = realFacts({
    evidence: {
      quickbooks_rows: 1234,
      stripe_rows: 567,
      stripe_invoices: 89,
      synced_at: '2026-11-30T02:05:00Z',
    },
    since: {
      previous_when: 'yesterday',
      previous_as_of: '2026-11-18',
      previous_created_at: '2026-11-29T02:05:00Z',
      changes: [
        { metric: 'mrr', period: '2026-10', unit: 'cents', before: 2080000, after: 1720000, change: -360000 },
        {
          metric: 'projected_runway_months_from_now',
          period: 'as-of',
          unit: 'count',
          before: 14,
          after: 13,
          change: -1,
        },
      ],
    },
    landed: [],
    // The practice run's Base never runs out (ADR-0101), so the runway card leads with its cash-flow-positive month.
    statuses: { [statusKey('cash_flow_positive_month', 'as-of', 'base')]: 'estimated' },
  });
  const run = { ...real(facts), meta: { ...real(facts).meta, created_at: '2026-11-30T02:05:00Z' } };
  const t = text(run, <CommandCenter />);

  it('Nova’s read of this month, from the saved rows (review fix 5: it said "Not ready yet")', () => {
    expect(t).not.toContain('Nova’s read of this month');
    expect(t).toMatch(/We have \$[\d.]+[KM] in the bank and lost \$72\.8K in October 2026 \(full month\)/);
    expect(t).toMatch(/MRR is \$17\.2K so far in November 2026/);
  });

  it('the trust line on real counts, without check counts', () => {
    expect(t).toContain('Built from 1,234 QuickBooks ledger lines and 567 Stripe records');
  });

  it('"since yesterday": the saved changes, in plain words', () => {
    expect(t).toContain('Since yesterday');
    expect(t).toContain('MRR for October 2026 went down $3,600 to $17,200.');
    expect(t).toContain('Runway went from 14 months to 13 months.');
  });

  it('the insight cards from the saved insights, and "just landed" with nothing in it', () => {
    expect(t).toContain('What changed in spending');
    expect(t).toContain('Northgate Contracting');
    expect(t).toContain('What changed in revenue');
    expect(t).toContain('Nothing landed this week.');
  });

  it('the honest tag under the runway card', () => {
    expect(t).toContain('Estimated: there isn’t enough history to be sure.');
  });

  it('no practice fact', () => {
    for (const w of PRACTICE_ONLY) expect(t, w).not.toContain(w);
  });

  it('one run only: says it is the first update', () => {
    const first = text(real(realFacts({ since: null, landed: [] })), <CommandCenter />);
    expect(first).toContain('This is your first update.');
  });

  it('nothing moved', () => {
    const still = text(
      real(
        realFacts({
          since: {
            previous_when: 'Fri, 20 Nov 2026',
            previous_as_of: null,
            previous_created_at: '2026-11-20T02:00:00Z',
            changes: [],
          },
        }),
      ),
      <CommandCenter />,
    );
    expect(still).toContain('Nothing moved');
    expect(still).toContain('Since Fri, 20 Nov 2026');
  });

  it('a "just landed" read that failed leaves the panel out (never a false "Nothing landed")', () => {
    const t = text(real(realFacts({ since: null, landed: [], landed_unread: true })), <CommandCenter />);
    expect(t).not.toContain('Just landed');
    expect(t).toContain('What changed in spending');
  });
});

describe('Spending on a real run', () => {
  it('the saved spending insight, and the hosting vendor as cloud spend', () => {
    const t = text(real(realFacts()), <Spending />);
    expect(t).toContain('What changed in spending');
    // Review fix 10 (6 Dec 2026): a hosting company counts as cloud (rules 2026.12.06-1).
    expect(t).toMatch(/Cloudharbor Hosting Cloud/);
    expect(t).not.toContain('No AI or cloud vendors found');
  });

  it('AI and cloud "none found" when the books have none', () => {
    const t = text(real(realFacts({ ai_cloud_spend: [] })), <Spending />);
    expect(t).toContain('No AI or cloud vendors found in your books this month.');
  });
});
