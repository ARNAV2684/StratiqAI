/**
 * Nova's canned answers (S2.2.7), marked "demo". Each answer reads the saved run and its facts and writes
 * them as sentences; it never calculates (rule 6). The grounded answers, from the engine and the number
 * checker, arrive in S11. The answer card's parts follow the competitor study (S2.6.10–S2.6.12, S2.8.5).
 */
import { AS_OF, findResult, type HireWhatIf, type SavedRun } from '@stratiq/mock-run';
import { bp, cents, monthCount, monthLong, monthsX100, type CashPoint } from '@stratiq/ui/nova';
import {
  cashFlowPositiveMonth,
  lastsWholeForecast,
  lastsWords,
  outMonthWords,
} from '@/lib/format/month-words';
import { hasRunFacts } from '@/lib/run/company-run';

export interface AnswerTile {
  label: string;
  value: string;
  sub?: string;
  tone?: 'gain' | 'warn' | 'risk';
}

export interface Answer {
  /** Always true until S11: canned from the run, not grounded by the AI. */
  demo: true;
  /** What Nova did, as a short checklist (S2.6.10). */
  steps: string[];
  verdict?: { tone: 'gain' | 'warn' | 'risk' | 'arc'; label: string };
  headline: string;
  body: string[];
  tiles?: AnswerTile[];
  chart?: { base: CashPoint[]; alt?: CashPoint[]; altLabel?: string };
  /** "What you could do", each with its figure. */
  todo?: { text: string; figure?: string }[];
  /** One offered next step that only reads. */
  next?: { label: string; to: string };
  sources: string[];
  checked_rows: number;
  sure: { level: 'High' | 'Medium' | 'Low'; reason: string };
  math: string[];
  followups?: string[];
  /** A multiple-choice question asked before a what-if it can't read clearly (S2.6.11). */
  clarify?: { question: string; options: { label: string; question: string }[] };
  /** A "do" request, as a draft only: Nova never sends or changes anything (S2.8.5). */
  draft?: { to: string; subject: string; body: string };
}

export const SKILLS = ['Runway check', 'What if…', 'Explain this number', 'What changed'] as const;

export const SUGGESTED = [
  'How long will our money last?',
  'Can we afford to hire two engineers?',
  'What changed last month?',
];

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, couple: 2 };

const series = (run: SavedRun, scenario: 'base' | 'worst' | 'best'): CashPoint[] =>
  run.results
    .filter((r) => r.metric === 'forecast_ending_cash' && r.scenario === scenario)
    .map((r) => ({ month: r.period, cents: r.value ?? 0 }));

function runway(run: SavedRun): Answer {
  const baseMonth = findResult(run, 'projected_runway_month', AS_OF, 'base')?.value ?? null;
  const baseN = findResult(run, 'projected_runway_months_from_now', AS_OF, 'base')?.value ?? null;
  const worstMonth = findResult(run, 'projected_runway_month', AS_OF, 'worst')?.value ?? null;
  const current = findResult(run, 'current_runway_months', AS_OF)?.value ?? null;
  const cash = findResult(run, 'available_cash', AS_OF)?.value ?? null;
  const burn = findResult(run, 'current_runway_average_net_cash_burn', AS_OF)?.value ?? null;
  return {
    demo: true,
    steps: [
      'Read the latest saved run',
      'Took the base case’s 24-month forecast',
      'Checked the worst and best cases',
    ],
    verdict: {
      tone: 'warn',
      label:
        cashFlowPositiveMonth(run) !== null || lastsWholeForecast(run)
          ? '24+ months on the base case'
          : `${monthCount(baseN)} on the base case`,
    },
    headline: `Your money ${lastsWords(run, 'base')}.`,
    body: [
      cashFlowPositiveMonth(run) !== null || lastsWholeForecast(run)
        ? 'That’s the base case: the bank balance stays above zero for all 24 months we forecast.'
        : 'That’s the base case: the first month the bank balance would reach zero or below if past growth continues.',
      `On the worst case it’s ${outMonthWords(run, 'worst')}. The best case ${lastsWords(run, 'best')}.`,
    ],
    tiles: [
      { label: 'Cash today', value: cents(cash) },
      { label: 'Average Net Cash Burn', value: cents(burn), sub: 'last 6 months' },
      { label: 'Runway at today’s burn', value: monthsX100(current), sub: 'cash ÷ burn', tone: 'warn' },
    ],
    chart: { base: series(run, 'base'), alt: series(run, 'worst'), altLabel: 'Worst case' },
    todo: [
      {
        text: 'Win back or replace the two customers who cancelled in November 2026',
        figure: cents(360000) + ' a month',
      },
      { text: 'Try a hire, a cut or a price change in the Decision Lab before deciding' },
    ],
    next: { label: 'Open the Cash Forecast', to: '/forecast' },
    sources: ['QuickBooks · 214 rows', 'Stripe · 12 subscriptions'],
    checked_rows: run.facts.trust.rows_matched,
    sure: { level: 'High', reason: '24 complete months of history' },
    math: [
      'Runway if past growth continues = the first forecast month the ending cash reaches zero or below (base case)',
      'Runway at today’s burn = available cash ÷ the 6-month average Net Cash Burn',
    ],
    followups: ['Can we afford to hire two engineers?', 'What changed last month?'],
  };
}

function hire(run: SavedRun, q: string): Answer {
  const n =
    Number(q.match(/\b(\d+)\b/)?.[1]) ||
    WORDS[Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(q)) ?? ''] ||
    0;
  const options = run.facts.what_ifs.filter((w) => w.cost_each === 1500000 && w.start_month === '2027-03');
  const pick: HireWhatIf | undefined = options.find((w) => w.people === n);
  if (!pick) {
    return {
      demo: true,
      steps: ['Read your question', 'Found a hire, but not how many people'],
      headline: 'How many people are you thinking of hiring?',
      body: [
        'Pick one and I’ll show what it does to your runway. Each is $15,000 a month per person, starting in March 2027.',
      ],
      sources: [],
      checked_rows: 0,
      sure: { level: 'Low', reason: 'I need one more detail first' },
      math: [],
      clarify: {
        question: 'How many people?',
        options: [1, 2, 3].map((p) => ({
          label: `${p} ${p === 1 ? 'person' : 'people'}`,
          question: `Can we afford to hire ${p} engineers?`,
        })),
      },
    };
  }
  const baseMonth = findResult(run, 'projected_runway_month', AS_OF, 'base')?.value ?? null;
  const altChart: CashPoint[] = series(run, 'base').map((p, i) => ({
    month: p.month,
    cents: pick.ending_cash[i] ?? 0,
  }));
  return {
    demo: true,
    steps: [
      'Read the base case',
      `Added ${pick.people} ${pick.people === 1 ? 'person' : 'people'} at ${cents(pick.cost_each)} a month each, from ${monthLong(pick.start_month)}`,
      'Found the new month cash runs out',
    ],
    verdict: { tone: 'risk', label: 'Yes, but runway gets shorter' },
    headline: `With ${pick.people} engineers from ${monthLong(pick.start_month)}, your money lasts until ${monthLong(pick.runway_month)}.`,
    body: [
      `Right now it ${lastsWords(run, 'base')}.`,
      'The hires are a fixed monthly cost from their start month; growth rates don’t scale them.',
    ],
    tiles: [
      { label: 'Right now', value: outMonthWords(run, 'base') },
      { label: `With ${pick.people} hires`, value: monthLong(pick.runway_month), tone: 'risk' },
      { label: 'Months from now', value: monthCount(pick.months_from_now) },
    ],
    chart: { base: series(run, 'base'), alt: altChart, altLabel: `With ${pick.people} hires` },
    todo: [
      { text: 'Start the second hire later, or one at a time', figure: 'try it in the Decision Lab' },
      { text: 'Replace the two November 2026 cancellations first', figure: cents(360000) + ' MRR' },
    ],
    next: { label: 'Try it in the Decision Lab', to: '/lab' },
    sources: ['QuickBooks · payroll', 'Base case forecast'],
    checked_rows: run.facts.trust.rows_matched,
    sure: { level: 'Medium', reason: 'Hire costs are your estimate, not your books' },
    math: [
      'Each forecast month: base ending cash − (people × cost each × months since the start month)',
      'Runway = the first month the result reaches zero or below',
    ],
    followups: ['How long will our money last?'],
  };
}

function changed(run: SavedRun): Answer {
  const spend = run.facts.insights.find((i) => i.area === 'spending')!;
  const rev = run.facts.insights.find((i) => i.area === 'revenue')!;
  const down = spend.change < 0;
  return {
    demo: true,
    steps: [
      `Compared ${monthLong(spend.period)} with ${monthLong(spend.previous_period)}`,
      'Ranked the biggest changes by vendor and customer',
    ],
    verdict: { tone: 'arc', label: 'Two things moved' },
    headline: `You spent ${bp(Math.abs(spend.change_bp ?? 0))} (${cents(Math.abs(spend.change))}) ${down ? 'less' : 'more'} than the month before, and MRR fell ${bp(Math.abs(rev.change_bp ?? 0))} so far in ${monthLong(rev.period)}.`,
    body: [
      `Biggest spending changes: ${spend.movers.map((m) => `${m.name} ${cents(m.change, { sign: true })}`).join(', ')}.`,
      `${rev.movers.map((m) => m.name).join(' and ')} cancelled, which is ${cents(Math.abs(rev.change))} of MRR.`,
    ],
    tiles: [
      {
        label: 'Spending',
        value: cents(spend.total),
        sub: `${cents(spend.change, { sign: true })} vs ${monthLong(spend.previous_period)}`,
        tone: down ? 'gain' : 'warn',
      },
      {
        label: 'MRR',
        value: cents(rev.total),
        sub: `${cents(rev.change, { sign: true })} so far in ${monthLong(rev.period)}`,
        tone: 'risk',
      },
    ],
    todo: [{ text: 'Ask the two customers why they left', figure: cents(Math.abs(rev.change)) + ' a month' }],
    next: { label: 'Open Spending', to: '/spending' },
    sources: ['QuickBooks · expenses', 'Stripe · subscriptions'],
    checked_rows: run.facts.trust.rows_matched,
    sure: { level: 'High', reason: 'Both months are in the books' },
    math: [
      'Change = this month − last month, per vendor and per customer',
      `${monthLong(rev.period)} isn’t closed yet, so MRR may still change`,
    ],
  };
}

function draft(run: SavedRun): Answer {
  return {
    demo: true,
    steps: ['Found the item', 'Wrote a draft for you to send'],
    headline: 'Here’s a draft. I haven’t sent anything.',
    body: ['Nova reads your numbers. It never changes your books or sends anything on its own.'],
    sources: [],
    checked_rows: 0,
    sure: { level: 'High', reason: 'It’s only a draft' },
    math: [],
    draft: {
      to: 'Your accountant',
      subject: 'Two $6,000 checks to Brightline Media',
      body: `Hi, could you check two $6,000 checks to Brightline Media on 7 and 16 May 2026? They may be a duplicate. Thanks. (From ${run.company.name}.)`,
    },
  };
}

function fallback(): Answer {
  return {
    demo: true,
    steps: ['Read your question'],
    headline: 'I can’t answer that one yet.',
    body: [
      'In this practice version I answer a few questions from your saved numbers. Full answers arrive with S11.',
    ],
    sources: [],
    checked_rows: 0,
    sure: { level: 'Low', reason: 'Not in the practice answers yet' },
    math: [],
    followups: SUGGESTED,
  };
}

/**
 * A real company (or one whose books are still being read) gets no canned answer: they are written around
 * the practice company's story. Grounded answers on its own numbers arrive with S11 (S9 chunk A).
 */
function notYet(): Answer {
  return {
    demo: true,
    steps: ['Read your question'],
    headline: 'I can’t answer questions about your numbers yet.',
    body: [
      'Answers checked against your own saved numbers arrive in a later step. Until then I won’t guess, and I won’t show you the practice company’s answers.',
      'Every number on your pages is already your own: click around them while you wait.',
    ],
    sources: [],
    checked_rows: 0,
    sure: { level: 'Low', reason: 'No answer given yet' },
    math: [],
  };
}

/** Picks the canned answer for a question. Only the practice run has them. */
export function answerFor(question: string, run: SavedRun | null): Answer {
  if (!run || !hasRunFacts(run)) return notYet();
  const q = question.toLowerCase();
  if (/hire|engineer|afford/.test(q)) return hire(run, q);
  if (/runway|last|run out|money left|how long/.test(q)) return runway(run);
  if (/chang|spend|spent|cost|last month|cancel|churn/.test(q)) return changed(run);
  if (/draft|email|write|send|remind/.test(q)) return draft(run);
  return fallback();
}
