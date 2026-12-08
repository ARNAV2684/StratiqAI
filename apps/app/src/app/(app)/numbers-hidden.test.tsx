// S9 chunk B · Every number gets hidden (Arnav, 30 Nov 2026: the seam "Every number gets hidden": with
// "Hide numbers" on, every number on all 10 pages is blurred, none missed). Each page is rendered on the
// practice run (the most numbers: every fact is filled) and on a real-shaped run, and every figure in its
// text must sit inside something the blur covers (`NUMBER_MARKS`). Misses: charts, which only draw in a
// real browser (their labels are covered by the blur's chart rule).
//
// It also keeps the figures in Nova's shared pieces covered (`packages/ui/src/nova/pieces.tsx`: the source
// chips, the insight movers, the "need you" count, the action and memory cards). Parked S4 (#402) edits that
// file too; whichever lands second takes the other's change with a merge commit (E25).
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { emptyFacts } from '@/lib/run/company-run';
import { NUMBER_MARKS } from '@/lib/shell/hide-numbers';

vi.mock('next/navigation', () => ({
  usePathname: () => '/command',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const real: SavedRun = {
  ...practiceRun,
  meta: { ...practiceRun.meta, run_id: 'run-7', trigger: 'nightly', is_mock: false, input_hash: '' },
  company: { ...practiceRun.company, company_id: 'c-acme', name: 'Acme, Inc.', is_test_company: false },
  facts: emptyFacts(),
};

const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr']);

/** Whether an element's opening tag carries one of the marks the blur covers. */
function marked(attrs: string): boolean {
  const classes = /\bclass="([^"]*)"/.exec(attrs)?.[1]?.split(/\s+/) ?? [];
  return NUMBER_MARKS.some((m) =>
    m.startsWith('.') ? classes.includes(m.slice(1)) : attrs.includes(` ${m.slice(1, -1)}`),
  );
}

const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?';
/** Dates and times are not amounts: they stay readable while numbers are hidden. */
const DATES = [
  new RegExp(`\\b\\d{1,2}(?: and \\d{1,2})? ${MONTH}(?: \\d{4})?`, 'g'), // 19 Nov 2026, 3 Oct, 7 and 16 May
  new RegExp(`\\b${MONTH} (?:\\d{1,2}, )?(?:\\d{4}|’\\d{2}|'\\d{2})`, 'g'), // Nov 2026, October 2026, Oct ’26
  /\b\d{4}-\d{2}(?:-\d{2})?\b/g, // 2026-10
  /\b\d{1,2}:\d{2}(?: ?[ap]m)?/gi, // 7:35 am
  /\b(?:19|20)\d{2}\b/g, // a year on its own
  /\b[SV]\d+(?:\.\d+)*\b/g, // the plan's own names: V1, S9, S10
];

/**
 * Fixed wording that is the same for every company: the app's rules and the period choices, never the
 * company's numbers. Each line is written out in full, so a new figure in any other text still fails.
 */
const FIXED = new Set([
  'A 24-month forecast from your own books. Base follows your average growth over your whole history; Worst and Best hold your hardest and best month of the last six.',
  'A 24-month forecast from your own books.',
  '“Estimated” marks months 13–24, where the forecast is less sure. “Growth capped” means the history grew faster than the cap allows.',
  'The next 13 weeks, week by week',
  'Nova’s demo built a weekly view from invoices and scheduled bills. V1 forecasts monthly for 24 months; the weekly view comes back when the engine reads invoices and bills.',
  'The “3 months of runway” line',
  'MRR × 12: the yearly pace',
  'MRR × 12',
  'Cash ÷ 6-month average burn',
  'Cash today divided by the average Net Cash Burn of the last 6 months',
  'Under 10% of October 2026 spending is uncategorised',
  '12-month line',
  '3 months of runway',
  // S9 chunk C, Home: the chart key and the runway card's "show the maths" (the engine's rules, in words).
  'Lower confidence (months 13–24)',
  'Lower confidence (under 6 months of history)',
  // Polish item 5: the case switcher's line says which stretch of history each case follows (a rule, in words).
  'If the trend of the last 6 months keeps going.',
  'If every month goes like your best month of the last 6.',
  'If every month goes like your hardest month of the last 6.',
  // S9 chunk D, Cash Forecast: current runway's rule, in words.
  '(cash today ÷ the average Net Cash Burn of the last 6 months)',
  'Runway at today’s burn = Available Cash ÷ the average monthly Net Cash Burn of the last 6 complete months',
  '6-month average Net Cash Burn',
  '“We said $165K; we spent $178K.” This needs a saved plan to compare against, which the engine keeps from S9.',
  // The redesign, step 8, the Visual Lab: colour keys, the forecast's caps, and what a burn multiple is.
  '8 in 10 futures',
  'under 6 months',
  '6 to 11',
  '12 to 24',
  'The base case uses your average growth. Here each replayed month is held to 20% growth (10% after the first year), so one unusual month counts for less and the two can differ.',
  'After the first 12 months, growth is held to 10% a month, as in your forecast.',
  'How much leaves the bank for each $1 of new yearly revenue you add. One number investors ask about, explained in plain words.',
  'The money that left the bank, divided by the new yearly revenue you added in the same months. New yearly revenue is the rise in MRR × 12, so a customer who leaves takes away from it. Under 1 is very good, 1 to 2 is good, and over 3 means growth is costing too much.',
]);
/** A figure: an amount, a count, a percentage, a multiple or a number of months. */
const FIGURE = /[$€£]?\d[\d,]*(?:\.\d+)?/;

/** Every figure in the page's text that sits outside every mark the blur covers. */
function unhiddenNumbers(html: string): string[] {
  const misses: string[] = [];
  const stack: boolean[] = [];
  const token = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g;
  let inStyle = false;
  for (const m of html.matchAll(token)) {
    const [, close, open, attrs = '', selfClose, text] = m;
    if (close) {
      if (close === 'style' || close === 'script') inStyle = false;
      stack.pop();
    } else if (open) {
      if (open === 'style' || open === 'script') inStyle = true;
      if (VOID.has(open) || selfClose) continue;
      // A choice the founder picks from (a radio: "Last 3 months", "2 people", "$10,000 each") is the app's own
      // fixed option, the same for every company, not one of the company's numbers.
      stack.push(marked(attrs) || attrs.includes('role="radio"') || (stack.at(-1) ?? false));
    } else if (text && !inStyle && !(stack.at(-1) ?? false)) {
      const decoded = text
        .replace(/&#x27;|&#39;/g, '’')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"');
      if (FIXED.has(decoded.trim())) continue;
      const plain = DATES.reduce((t, d) => t.replace(d, ' '), decoded);
      if (FIGURE.test(plain)) misses.push(decoded.trim());
    }
  }
  return misses;
}

const render = (run: SavedRun, node: ReactNode) =>
  renderToString(<RunProvider run={run}>{node}</RunProvider>);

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

describe('every number gets hidden', () => {
  it('the check itself catches a figure outside the marks, and passes one inside', () => {
    expect(unhiddenNumbers('<p>We have $1.2M left</p>')).toEqual(['We have $1.2M left']);
    expect(unhiddenNumbers('<p>We have <span class="num">$1.2M</span> left</p>')).toEqual([]);
    expect(unhiddenNumbers('<p>Data as of 19 Nov 2026 · Last synced 7:35 am</p>')).toEqual([]);
  });

  it('Nova’s answers in the chat hide their numbers too', async () => {
    const { AnswerCard } = await import('@/components/nova/console/answer-card');
    const { SUGGESTED, answerFor } = await import('@/components/nova/console/answers');
    const misses = SUGGESTED.flatMap((q) =>
      unhiddenNumbers(
        render(practiceRun, <AnswerCard a={answerFor(q, practiceRun)} onFollowup={() => {}} />),
      ).map((t) => `${q}: ${t}`),
    );
    expect(misses).toEqual([]);
  });

  it('Nova’s real answers (S11.4.1) hide their numbers too, and so do the founder’s own', async () => {
    const { NovaAnswerCard } = await import('@/components/nova/chat/nova-answer-card');
    const { CHAT_SUGGESTED } = await import('@/components/nova/chat/chat-thread');
    const { suggestedQuestions } = await import('@/lib/nova/suggestions');
    const { answersOnTheTour } = await import('@/lib/nova/testing/tour-answers');
    // S11.8.5 (chunk H, Arnav's seam "Every part draws, all hidden"): every part of the card, the folded
    // steps, the reason beside the chip, the follow-up's buttons, the draft and the accountant's note, and an
    // older answer's own date, drawn and covered.
    const answers = await answersOnTheTour([
      ...new Set([...CHAT_SUGGESTED, ...suggestedQuestions(practiceRun)]),
      'When does cash run out in the worst case?',
      'Can you file our taxes?',
      'Can we afford to hire?',
      'Pay the Northgate Contracting invoice',
    ]);
    // S11.4.2, S11.4.3 (chunk I): drawn where the rows drawer is, so the evidence line is its chip, and with the
    // "numbers were refreshed" note.
    const { DrillProvider } = await import('@/components/nova/drill/drill');
    // S11.4.5 (chunk J): with the thumbs and "Copy answer" row at the foot.
    const { AnswerActions } = await import('@/components/nova/chat/answer-actions');
    const misses = answers.flatMap(([q, a]) =>
      unhiddenNumbers(
        render(
          practiceRun,
          <DrillProvider>
            <NovaAnswerCard
              a={a}
              onFollowup={() => {}}
              currentAsOf="2026-11-26"
              refreshed
              actions={<AnswerActions a={a} mode="practice" messageId={null} initial="up" />}
            />
          </DrillProvider>,
        ),
      ).map((t) => `${q}: ${t}`),
    );
    expect(misses).toEqual([]);
    const { Figures } = await import('@stratiq/ui/nova');
    expect(
      unhiddenNumbers(
        render(
          practiceRun,
          <p>
            <Figures text="Can we spend $40k on ads?" />
          </p>,
        ),
      ),
    ).toEqual([]);
  });

  for (const [label, run] of [
    ['the practice run', practiceRun],
    ['a real company run', real],
  ] as const)
    it(`on ${label}, no page shows a number the blur misses`, () => {
      const misses = pages.flatMap(([name, page]) =>
        unhiddenNumbers(render(run, page())).map((t) => `${name}: ${t}`),
      );
      expect(misses).toEqual([]);
    });
});
