// The review of 23 Dec 2026, item 03: "Never" is gone. Every page is rendered on the practice run, and on the
// same run with Base lasting the forecast, turning cash-flow positive, or not burning cash at all.
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { withSaved } from '@/lib/format/testing/with-saved';

vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

// Nova's hello slides in after a moment; with reduced motion it is there from the start.
vi.mock('@stratiq/ui/nova/kit', async (original) => ({
  ...(await original<typeof import('@stratiq/ui/nova/kit')>()),
  useReducedMotion: () => true,
}));

const NOT_OUT = {
  'projected_runway_status:runs_out|base': null,
  'projected_runway_month|base': null,
  'projected_runway_months_from_now|base': null,
};
const lasting = withSaved({ ...NOT_OUT, 'projected_runway_status:more_than_24_months|base': 1 });
const positive = withSaved({
  ...NOT_OUT,
  'projected_runway_status:cash_flow_positive|base': 1,
  'cash_flow_positive_month|base': 202708,
});
const notBurning = withSaved(
  { current_runway_months: null, current_runway_average_net_cash_burn: -50_000 },
  positive,
);
const RUNS: [string, SavedRun][] = [
  ['runs out', practiceRun],
  ['lasts the forecast', lasting],
  ['turns cash-flow positive', positive],
  ['is not burning cash', notBurning],
];

const NEVER = /never runs? out|\bNever\b.*?\b(cash|money|runway)\b/i;
/** The page's words, one line per element, so a line is matched on its own and not with its neighbours. */
const lines = (run: SavedRun, node: ReactNode) =>
  renderToString(<RunProvider run={run}>{node}</RunProvider>)
    .replace(/<!--.*?-->/g, '')
    .replace(/<\/(p|h\d|li|dd|dt|td|th|div|section|button|b)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, '’')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

const pages: Record<string, () => ReactNode> = {};
beforeAll(async () => {
  const [c, f, h, r, s, a, l, b, w] = await Promise.all([
    import('./command/command-center'),
    import('./forecast/cash-forecast'),
    import('./health-check/health-check'),
    import('./revenue/revenue'),
    import('./spending/spending'),
    import('./alerts/alerts'),
    import('./lab/decision-lab'),
    import('./report/board-report'),
    import('@/components/nova/intro/wake'),
  ]);
  Object.assign(pages, {
    'Command Center': () => <c.CommandCenter />,
    'Cash Forecast': () => <f.CashForecast />,
    'Health Check': () => <h.HealthCheck />,
    Revenue: () => <r.Revenue />,
    Spending: () => <s.Spending />,
    Alerts: () => <a.Alerts />,
    'Decision Lab': () => <l.DecisionLab />,
    'Board Report': () => <b.BoardReport />,
    'Nova’s greeting': () => <w.Wake />,
  });
}, 60_000);

describe('the runway on every page', () => {
  for (const [what, run] of RUNS)
    it(`no page says money never runs out when Base ${what}`, () => {
      const said = Object.entries(pages).flatMap(([name, page]) =>
        lines(run, page())
          .filter((l) => NEVER.test(l) || /if (your )?trends (continue|keep)/i.test(l))
          .map((l) => `${name}: ${l}`),
      );
      expect(said).toEqual([]);
    });

  it('no sample answer from Nova says it either', async () => {
    const { AnswerCard } = await import('@/components/nova/console/answer-card');
    const { SUGGESTED, answerFor } = await import('@/components/nova/console/answers');
    for (const [, run] of RUNS)
      for (const q of SUGGESTED) {
        const said = lines(run, <AnswerCard a={answerFor(q, run)} onFollowup={() => {}} />);
        expect(said.filter((l) => NEVER.test(l) || /trends (continue|keep)/i.test(l))).toEqual([]);
      }
  });

  it('gives the months and the month when Base runs out, and 24+ months when it lasts', () => {
    const command = (run: SavedRun) => lines(run, pages['Command Center']!()).join('\n');
    expect(command(practiceRun)).toContain('Runway if past growth continues, base case');
    expect(command(practiceRun)).toContain('Money runs out in October 2027');
    for (const run of [lasting, positive]) {
      expect(command(run)).toContain('24+ months');
      expect(command(run)).not.toContain('until —');
    }
    expect(command(positive)).toContain('cash-flow positive in August 2027');
  });

  it('says so, with no month figure, when the company is not burning cash', () => {
    for (const name of ['Command Center', 'Cash Forecast'])
      expect(lines(notBurning, pages[name]!()).join('\n'), name).toContain(
        'You’re not burning cash right now.',
      );
  });

  it('greets with today’s burn first, then past growth', () => {
    expect(lines(practiceRun, pages['Nova’s greeting']!()).join('\n')).toContain(
      'At today’s burn, cash lasts 9.79 months. If past growth continues, it lasts 12 months.',
    );
  });
});
