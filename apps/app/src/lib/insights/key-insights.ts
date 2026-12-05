/**
 * Polish item 11 (Anshuman's review of 1 Dec 2026, agreed 2 Dec): Key insights. Each one says what
 * happened, why it matters and the next step, like the "Insights" cards of the vendors' demo
 * (`..\demo-analysis\`). Arnav, 5 Dec 2026: "On Command Center (Recommended)" for the top three, and "Fixed
 * sentences (Recommended)": the words are written here once and filled with the run's saved figures.
 *
 * Pure: every figure is a saved result row or a run fact, looked up and written in words (rule 6, lesson
 * E18). Nothing is worked out. Which insights show, and in what order, follows fixed rules, so the same run
 * always gives the same list.
 */
import { AS_OF, findResult, seriesOf, type SavedRun } from '@stratiq/mock-run';
import { bp, cents, monthLong, monthsX100 } from '@stratiq/ui/nova';
import { signedRate } from '@/lib/forecast/case-assumption';
import {
  cancelledCustomers,
  cashFlowPositiveMonth,
  forMonth,
  lastsWholeForecast,
} from '@/lib/format/month-words';

export type InsightId = 'runway' | 'revenue' | 'trend' | 'spending' | 'concentration' | 'books';

/** The pages that show their own insights. Command Center shows the top three of all of them. */
export type InsightPage = 'forecast' | 'revenue' | 'spending';

/** The status chip: how urgent the insight is. */
export type InsightStatus = 'act' | 'watch' | 'healthy' | 'steady';

export const STATUS_WORDS: Record<InsightStatus, string> = {
  act: 'Act now',
  watch: 'Watch closely',
  healthy: 'Healthy',
  steady: 'Steady',
};

export interface KeyInsight {
  id: InsightId;
  status: InsightStatus;
  /** What the insight is about: "Runway at today's burn". */
  title: string;
  /** The one figure in big type: "9.79 months". */
  headline: string;
  /** What happened, from saved figures. */
  what: string;
  why: string;
  next: string;
  /** Where the next step goes (an app path), with its link's words. */
  href: string;
  hrefLabel: string;
  /** The question "Ask Nova" writes into the chat (not sent), and the saved figure it is about. */
  question: string;
  about: { metric: string; period: string; scenario: '' | 'base' };
  pages: InsightPage[];
}

/** Below these, Runway at today's burn is "Act now" or "Watch closely" (months × 100). On the review list. */
export const RUNWAY_ACT_X100 = 600;
export const RUNWAY_WATCH_X100 = 1200;
/** MRR falling by this much or more in a month is "Act now" (bp). */
export const MRR_DROP_ACT_BP = -1000;
/** Spending rising by this much or more in a month is "Watch closely" (bp). */
export const SPEND_RISE_WATCH_BP = 1000;
/** The biggest customer's share of MRR from which concentration shows, and from which it's "Act now" (bp). */
export const CONCENTRATION_WATCH_BP = 2500;
export const CONCENTRATION_ACT_BP = 5000;

const ORDER: InsightId[] = ['runway', 'revenue', 'trend', 'spending', 'concentration', 'books'];
const URGENCY: InsightStatus[] = ['act', 'watch', 'healthy', 'steady'];

const saved = (run: SavedRun, metric: string, scenario: '' | 'base' | 'worst' = ''): number | null => {
  const row = findResult(run, metric, AS_OF, scenario);
  return row && row.unit !== 'unavailable' ? row.value : null;
};

/** "A and B", "A, B and C". */
const names = (list: string[]): string =>
  list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;

/** How the worst case ends, as part of a sentence. */
function worstLine(run: SavedRun): string {
  const positive = cashFlowPositiveMonth(run, 'worst');
  if (positive !== null) return `even the worst case turns cash-flow positive by ${monthLong(positive)}`;
  if (lastsWholeForecast(run, 'worst')) return 'even the worst case lasts more than 24 months';
  const month = saved(run, 'projected_runway_month', 'worst');
  return month === null ? '' : `on the worst case the money runs out in ${monthLong(month)}`;
}

function runwayInsight(run: SavedRun): KeyInsight | null {
  const months = saved(run, 'current_runway_months');
  const average = saved(run, 'current_runway_average_net_cash_burn');
  const cash = saved(run, 'available_cash');
  if (cash === null || average === null) return null;
  const burning = average > 0;
  if (burning && months === null) return null;
  const status: InsightStatus = !burning
    ? 'healthy'
    : months! < RUNWAY_ACT_X100
      ? 'act'
      : months! < RUNWAY_WATCH_X100
        ? 'watch'
        : 'healthy';

  const positive = cashFlowPositiveMonth(run, 'base');
  const outMonth = saved(run, 'projected_runway_month', 'base');
  const worst = worstLine(run);
  const trend =
    positive !== null
      ? `If trends continue, the money never runs out: you turn cash-flow positive by ${monthLong(positive)}.`
      : lastsWholeForecast(run, 'base')
        ? 'If trends continue, the money lasts the whole 24 months we forecast.'
        : outMonth !== null
          ? `If trends continue, the money runs out in ${monthLong(outMonth)}.`
          : '';
  const why =
    status === 'healthy'
      ? `${trend} ${worst ? `And ${worst}.` : ''}`.trim()
      : `${trend} That depends on the trend holding: ${worst || 'the worst case isn’t worked out yet'}. Raising money or cutting costs takes months, so the time to plan is now.`;

  return {
    id: 'runway',
    status,
    title: 'Runway at today’s burn',
    headline: burning ? monthsX100(months) : 'Cash-flow positive',
    what: burning
      ? `${cents(cash)} in the bank against an average Net Cash Burn of ${cents(average)} a month over the last 6 complete months.`
      : `${cents(cash)} in the bank, and over the last 6 complete months more came in than went out.`,
    why,
    next:
      status === 'healthy'
        ? 'Nothing to do now. Look at the worst case on the Cash Forecast once a month.'
        : 'Compare the three cases on the Cash Forecast, then try a cut or a raise in the Decision Lab.',
    href: '/forecast',
    hrefLabel: 'Open the Cash Forecast',
    question: 'How long will our money last?',
    about: { metric: 'current_runway_months', period: AS_OF, scenario: '' },
    pages: ['forecast'],
  };
}

function trendInsight(run: SavedRun, digits: number): KeyInsight | null {
  const revenue = saved(run, 'growth_revenue_raw', 'base');
  const cost = saved(run, 'growth_cost_raw', 'base');
  if (revenue === null || cost === null) return null;
  const what = `Over your whole history, revenue grew ${signedRate(revenue, digits)} a month on average and spending ${signedRate(cost, digits)} a month.`;
  if (cost > revenue)
    return {
      id: 'trend',
      status: 'watch',
      title: 'Spending is growing faster than revenue',
      headline: `Spending ${signedRate(cost, digits)} a month`,
      what,
      why: 'While spending grows faster, each month’s burn is bigger than the last, and the forecast carries that forward.',
      next: 'See which costs are rising on Spending.',
      href: '/spending',
      hrefLabel: 'Open Spending',
      question: 'Is our spending growing faster than our revenue?',
      about: { metric: 'growth_cost_raw', period: AS_OF, scenario: 'base' },
      pages: ['forecast', 'spending'],
    };
  return {
    id: 'trend',
    status: 'healthy',
    title: 'Revenue is growing faster than spending',
    headline: `Revenue ${signedRate(revenue, digits)} a month`,
    what,
    why: 'That gap is what moves you toward cash-flow positive. The forecast carries it forward, with growth capped at 20% a month in the first year and 10% in the second.',
    next: 'Nothing to do now. Check it each month on the Cash Forecast.',
    href: '/forecast',
    hrefLabel: 'Open the Cash Forecast',
    question: 'Is our spending growing faster than our revenue?',
    about: { metric: 'growth_revenue_raw', period: AS_OF, scenario: 'base' },
    pages: ['forecast', 'spending'],
  };
}

function revenueInsight(run: SavedRun): KeyInsight | null {
  const r = run.facts.insights.find((i) => i.area === 'revenue');
  if (!r) return null;
  const down = r.change < 0;
  const status: InsightStatus =
    r.change === 0
      ? 'steady'
      : down
        ? r.change_bp !== null && r.change_bp <= MRR_DROP_ACT_BP
          ? 'act'
          : 'watch'
        : 'healthy';
  const share = r.change_bp === null ? '' : ` (${bp(Math.abs(r.change_bp))})`;
  const moved =
    r.change === 0
      ? `the same as in ${monthLong(r.previous_period)}`
      : `${cents(Math.abs(r.change))}${share} ${down ? 'less' : 'more'} than in ${monthLong(r.previous_period)}`;
  const cancelled = cancelledCustomers(run);
  const who = cancelled ? names(cancelled.names) : '';
  return {
    id: 'revenue',
    status,
    title: 'MRR',
    headline: r.change === 0 ? cents(r.total) : `${cents(r.change, { sign: true })} a month`,
    what: `MRR is ${cents(r.total)} ${forMonth(r.period, r.in_flight)}, ${moved}.${cancelled ? ` ${who} cancelled.` : ''}`,
    why: down
      ? `Lost MRR comes off every month from now on, until it’s won back.${r.in_flight ? ' The month is still under way, so this may move.' : ''}`
      : r.change === 0
        ? 'No customer joined, left or changed plan.'
        : 'New and bigger subscriptions add to every month from here, which moves runway out.',
    next: cancelled
      ? `Talk to ${who} before the next invoices go out.`
      : down
        ? 'See which customers moved on Revenue.'
        : 'See which customers grew on Revenue.',
    href: '/revenue',
    hrefLabel: 'Open Revenue',
    question: down ? 'Why did our MRR drop?' : 'What’s behind our MRR?',
    about: { metric: 'mrr', period: r.period, scenario: '' },
    pages: ['revenue'],
  };
}

function spendingInsight(run: SavedRun): KeyInsight | null {
  const s = run.facts.insights.find((i) => i.area === 'spending');
  if (!s) return null;
  const up = s.change > 0;
  const status: InsightStatus =
    s.change === 0
      ? 'steady'
      : up
        ? s.change_bp === null || s.change_bp >= SPEND_RISE_WATCH_BP
          ? 'watch'
          : 'steady'
        : 'healthy';
  const share = s.change_bp === null ? '' : ` (${bp(Math.abs(s.change_bp))})`;
  const top = s.movers[0];
  const topWords = top
    ? ` The biggest move: ${top.name}, ${cents(top.change, { sign: true })}${top.previous === 0 ? ' (new this month)' : top.current === 0 ? ' (nothing this month)' : ''}.`
    : '';
  return {
    id: 'spending',
    status,
    title: 'Spending',
    headline: cents(s.change, { sign: true }),
    // The change only, like the insight card: the practice run's spending total is Expenses without COGS,
    // not the engine's Gross Burn (found 5 Dec 2026; on the review list), so the total isn't quoted.
    what:
      s.change === 0
        ? `You spent the same ${forMonth(s.period, s.in_flight)} as in ${monthLong(s.previous_period)}.${topWords}`
        : `You spent ${cents(Math.abs(s.change))}${share} ${up ? 'more' : 'less'} ${forMonth(s.period, s.in_flight)} than in ${monthLong(s.previous_period)}.${topWords}`,
    why: up
      ? 'A rise that repeats makes every month’s burn bigger.'
      : 'If it holds, the forecast starts from a lower burn.',
    next: top
      ? `Check whether ${top.name}’s change is a one-off or will repeat.`
      : 'See what moved on Spending.',
    href: '/spending',
    hrefLabel: 'Open Spending',
    question: `What changed in our spending in ${monthLong(s.period)}?`,
    about: { metric: 'gross_burn', period: s.period, scenario: '' },
    pages: ['spending'],
  };
}

function concentrationInsight(run: SavedRun): KeyInsight | null {
  const last = seriesOf(run, 'top_customer_concentration').at(-1);
  if (!last || last.unit === 'unavailable' || last.value === null) return null;
  if (last.value < CONCENTRATION_WATCH_BP) return null;
  return {
    id: 'concentration',
    status: last.value >= CONCENTRATION_ACT_BP ? 'act' : 'watch',
    title: 'One customer is a big share of MRR',
    headline: bp(last.value),
    what: `Your biggest customer brings in ${bp(last.value)} of your MRR (${monthLong(last.period)}).`,
    why: `If they left, ${bp(last.value)} of your recurring revenue would go at once.`,
    next: 'Know their renewal date, and keep in touch with them before it.',
    href: '/revenue',
    hrefLabel: 'Open Revenue',
    question: 'Which customers bring in most of our revenue?',
    about: { metric: 'top_customer_concentration', period: last.period, scenario: '' },
    pages: ['revenue'],
  };
}

function booksInsight(run: SavedRun): KeyInsight | null {
  const flagged = seriesOf(run, 'uncategorised_flag').at(-1);
  if (!flagged || flagged.value !== 1) return null;
  const share = findResult(run, 'uncategorised_share', flagged.period)?.value ?? null;
  if (share === null) return null;
  return {
    id: 'books',
    status: 'watch',
    title: 'Books to tidy',
    headline: bp(share),
    what: `${bp(share)} of the transactions ${forMonth(flagged.period, false)} have no category.`,
    why: 'Spending by category and the burn behind it can be off until they’re sorted.',
    next: 'Send the list to your accountant from Action required.',
    href: '/alerts',
    hrefLabel: 'Open Action required',
    question: 'Which transactions have no category?',
    about: { metric: 'uncategorised_share', period: flagged.period, scenario: '' },
    pages: ['spending'],
  };
}

/** Every insight the run supports, most urgent first; ties keep a fixed order (runway first). */
export function allInsights(run: SavedRun, digits = 2): KeyInsight[] {
  const found: (KeyInsight | null)[] = [
    runwayInsight(run),
    revenueInsight(run),
    trendInsight(run, digits),
    spendingInsight(run),
    concentrationInsight(run),
    booksInsight(run),
  ];
  return found
    .filter((i): i is KeyInsight => i !== null)
    .sort(
      (a, b) =>
        URGENCY.indexOf(a.status) - URGENCY.indexOf(b.status) || ORDER.indexOf(a.id) - ORDER.indexOf(b.id),
    );
}

/** Command Center's Key insights: the three that matter most right now. */
export const keyInsights = (run: SavedRun, digits = 2, count = 3): KeyInsight[] =>
  allInsights(run, digits).slice(0, count);

/** A page's own insights, most urgent first. */
export const pageInsights = (run: SavedRun, page: InsightPage, digits = 2): KeyInsight[] =>
  allInsights(run, digits).filter((i) => i.pages.includes(page));
