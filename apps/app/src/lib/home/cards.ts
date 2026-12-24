/**
 * Home's four cards (S9.2.2): cash, projected runway with current runway beside it, Net Cash Burn and MRR,
 * each with "explain" (S9.4.1) and "Ask about this" (S9.4.2).
 *
 * Every figure is a saved result row, looked up and never worked out (rule 6, lesson E18). The cards follow the
 * top bar's date range (S9.1.2). Arnav, 30 Nov 2026:
 * - a card shows the range's last whole month ("Last month of the range"), with a small line of each month in
 *   the range; the cash card's big number is Available Cash today ("Cash today"), with month-end cash in its
 *   line and Compare;
 * - "Compare" puts the previous period's saved figure beside it, never a difference or a % worked out on
 *   screen (flaw 2 on the S9 page). The engine saves no % change for these four, so none shows;
 * - runway is saved only for today, so with Compare on it says there is no earlier figure ("Say "no earlier
 *   figure"").
 */
import { AS_OF, findResult, seriesOf, type SavedRun, type Scenario, type Unit } from '@stratiq/mock-run';
import { dayLong, monthLong } from '@stratiq/ui/nova';
import type { NovaPrefill } from '@/lib/nova/prefill';
import { rangeMonths, type View } from '@/lib/shell/date-range';

/** One saved figure: the row it was read from. `value` is null when the run has no such row. */
export interface Figure {
  metric: string;
  period: string;
  scenario: Scenario;
  value: number | null;
  unit: Unit;
}

/** Home's four cards, and the rooms' cards built the same way (chunk D: the four burns). */
export type CardId =
  'cash' | 'runway' | 'net_cash_burn' | 'mrr' | 'gross_burn' | 'cash_burn' | 'operating_net_burn';

/** What sits beside the card with Compare on: the earlier saved figure, or a note that none is saved. */
export type Beside = { kind: 'figure'; figure: Figure } | { kind: 'none'; note: string };

/** One "show the maths" block: the rule in words, then each saved figure it uses, named. */
export interface MathBlock {
  formula: string;
  steps: { label: string; figure: Figure }[];
}

/** What "Ask about this" hands Nova's chat: the question, and the number it is about (S11 answers it). */
export type AskAbout = NovaPrefill;

export interface HomeCard {
  id: CardId;
  /** The card's name, in founders' words. */
  title: string;
  main: Figure;
  /** What the big number is for, in words: "Today, Thu 19 Nov 2026" or "October 2026". */
  when: string;
  /** Null with Compare off. */
  previous: Beside | null;
  /** Each month of the range, oldest first, for the small line. Empty for figures saved only for today. */
  series: Figure[];
  /** True when a rise is good news (cash, MRR), false when it isn't (burn). Colours only; nothing is compared. */
  upIsGood: boolean;
  /** "Explain" (S9.4.1): a plain sentence, the technical name, and "show the maths" from saved figures. */
  plain: string;
  technical: string;
  maths: MathBlock[];
  ask: AskAbout;
  /** "More details": the room behind the card, or null on a card that already sits in its room. */
  more: string | null;
  /** Runway only: the month cash runs out (Base), current runway, and the saved status (`runs_out`, …). */
  runsOut?: Figure;
  /** Runway only, ADR-0101: the month Base turns cash-flow positive, when its cash lasts the forecast. */
  positive?: Figure;
  current?: Figure;
  status?: string | null;
}

function figure(run: SavedRun, metric: string, period: string, scenario: Scenario = ''): Figure {
  const row = findResult(run, metric, period, scenario);
  return { metric, period, scenario, value: row?.value ?? null, unit: row?.unit ?? 'unavailable' };
}

/** The saved monthly rows of a metric from `from` to `to` ('YYYY-MM', both included), oldest first. */
function monthsOf(run: SavedRun, metric: string, from: string, to: string): Figure[] {
  return seriesOf(run, metric)
    .filter((r) => r.period >= from && r.period <= to)
    .map((r) => ({ metric, period: r.period, scenario: r.scenario, value: r.value, unit: r.unit }));
}

/** The saved status of projected runway for a case: the part after `projected_runway_status:` whose flag is 1. */
export function runwayStatus(run: SavedRun, scenario: Scenario): string | null {
  const row = run.results.find(
    (r) =>
      r.metric.startsWith('projected_runway_status:') &&
      r.period === AS_OF &&
      r.scenario === scenario &&
      r.value === 1,
  );
  return row ? row.metric.slice('projected_runway_status:'.length) : null;
}

const NONE_SAVED: Beside = { kind: 'none', note: 'No earlier figure saved' };

/** A saved `yyyymm` code (202711) written as the period it names ('2027-11'). */
const periodOf = (yyyymm: number): string => `${String(yyyymm).slice(0, 4)}-${String(yyyymm).slice(4, 6)}`;

const about = (run: SavedRun, f: Figure): AskAbout['about'] => ({
  run_id: run.meta.run_id,
  metric: f.metric,
  period: f.period,
  scenario: f.scenario,
});

/**
 * The lookups every card is built from, for one run and the founder's view: the range, the month a card shows,
 * a saved figure, the earlier period's figure, and a monthly card's figures. Lookups only (rule 6).
 */
export function cardKit(run: SavedRun, view: View) {
  const range = rangeMonths(view.range, run.company.data_as_of);
  const month = monthLong(range.to);
  const at = (metric: string) => figure(run, metric, range.to);
  /** The previous period's saved figure, or the note when the run has none (before its first month). */
  const beside = (metric: string): Beside | null => {
    if (!view.compare) return null;
    const earlier = figure(run, metric, range.previous.to);
    return earlier.value === null ? NONE_SAVED : { kind: 'figure', figure: earlier };
  };
  return {
    range,
    month,
    today: `Today, ${dayLong(run.company.data_as_of)}`,
    at,
    beside,
    figure: (metric: string, period: string, scenario: Scenario = '') =>
      figure(run, metric, period, scenario),
    about: (f: Figure) => about(run, f),
    /** A monthly card's figures: the range's last month, the earlier period beside it, the range's line. */
    monthly: (metric: string) => ({
      main: at(metric),
      when: month,
      previous: beside(metric),
      series: monthsOf(run, metric, range.from, range.to),
    }),
  };
}

export function homeCards(run: SavedRun, view: View): HomeCard[] {
  const { month, at, today, monthly } = cardKit(run, view);

  // Arnav, 30 Nov 2026: "Cash today": the big number is Available Cash on the as-of date; the small line and
  // Compare stay month-end cash for the range.
  const available = figure(run, 'available_cash', AS_OF);
  const cash = { ...monthly('cash_month_end'), main: available, when: today };
  const monthEnd = at('cash_month_end');

  const runsOut = figure(run, 'projected_runway_month', AS_OF, 'base');
  const runsOutMonth = runsOut.value === null ? null : periodOf(runsOut.value);
  const status = runwayStatus(run, 'base');
  // ADR-0101 (Spec section 5): Base lasts the forecast and turns cash-flow positive; that month leads.
  const positive =
    status === 'cash_flow_positive' ? figure(run, 'cash_flow_positive_month', AS_OF, 'base') : null;
  const positiveMonth = positive?.value == null ? null : periodOf(positive.value);
  const runway = {
    main: positive ?? figure(run, 'projected_runway_months_from_now', AS_OF, 'base'),
    runsOut,
    ...(positive ? { positive } : {}),
    current: figure(run, 'current_runway_months', AS_OF),
  };
  const runwayPlain = positiveMonth
    ? `On the Base case, the money lasts 24+ months. You turn cash-flow positive by ${monthLong(positiveMonth)}.`
    : status === 'more_than_24_months'
      ? 'On the Base case, the money lasts 24+ months: the whole forecast.'
      : status === 'out_of_cash_now'
        ? 'Your cash is already at zero or below.'
        : runsOutMonth
          ? `On the Base case, the money runs out in ${monthLong(runsOutMonth)}.`
          : 'Runway if past growth continues isn’t worked out yet.';

  const burn = monthly('net_cash_burn');
  const mrr = monthly('mrr');

  return [
    {
      id: 'cash',
      title: 'Cash',
      ...cash,
      upIsGood: true,
      plain: 'Money in your bank accounts today. Credit cards, loans and unpaid invoices are not counted.',
      technical: 'Available Cash',
      maths: [
        {
          formula: 'Available Cash = your bank accounts’ balances on the day your data is as of',
          steps: [{ label: `Available Cash, ${dayLong(run.company.data_as_of)}`, figure: available }],
        },
        {
          formula: 'The small line: the same balances on each month’s last day',
          steps: [{ label: `Month-end cash, ${month}`, figure: monthEnd }],
        },
      ],
      // Arnav, 2 Dec 2026: "\"What's behind our cash in the bank today?\"": Nova answers it with today's cash.
      ask: { question: 'What’s behind our cash in the bank today?', about: about(run, available) },
      more: '/forecast',
    },
    {
      id: 'runway',
      title: 'Runway if past growth continues',
      ...runway,
      when: today,
      previous: view.compare ? NONE_SAVED : null,
      series: [],
      upIsGood: true,
      status,
      plain: runwayPlain,
      technical: 'Runway if past growth continues (Base case), with runway at today’s burn beside it',
      maths: [
        ...(positive && positiveMonth
          ? [
              {
                formula:
                  'Runway if past growth continues = 24+ months: cash stays above zero for the whole forecast, and turns cash-flow positive (more coming in than going out)',
                steps: [
                  { label: 'Cash-flow positive from (Base)', figure: positive },
                  {
                    label: 'Lowest ending cash on the way (Base)',
                    figure: figure(run, 'lowest_projected_balance', AS_OF, 'base'),
                  },
                ],
              },
            ]
          : []),
        ...(runsOutMonth
          ? [
              {
                formula:
                  'Runway if past growth continues = the first forecast month whose ending cash is zero or below',
                steps: [
                  {
                    label: `Ending cash, ${monthLong(runsOutMonth)} (Base)`,
                    figure: figure(run, 'forecast_ending_cash', runsOutMonth, 'base'),
                  },
                  { label: 'Months from now', figure: runway.main },
                ],
              },
            ]
          : []),
        {
          formula:
            'Runway at today’s burn = Available Cash ÷ the average monthly Net Cash Burn of the last 6 complete months',
          steps: [
            { label: 'Available Cash', figure: available },
            {
              label: '6-month average Net Cash Burn',
              figure: figure(run, 'current_runway_average_net_cash_burn', AS_OF),
            },
            { label: 'Runway at today’s burn', figure: runway.current },
          ],
        },
      ],
      ask: {
        question: runsOutMonth
          ? `Why does our money run out in ${monthLong(runsOutMonth)}?`
          : 'How long will our money last?',
        about: about(run, runway.main),
      },
      more: '/forecast',
    },
    {
      id: 'net_cash_burn',
      title: 'Net Cash Burn',
      ...burn,
      upIsGood: false,
      plain: `What went out of the bank minus what came in, in ${month}.`,
      technical: 'Net Cash Burn',
      maths: [
        {
          formula: 'Net Cash Burn = Cash Burn − Cash Revenue',
          steps: [
            { label: `Cash Burn, ${month}`, figure: at('cash_burn') },
            { label: `Cash Revenue, ${month}`, figure: at('cash_revenue') },
            { label: `Net Cash Burn, ${month}`, figure: burn.main },
          ],
        },
      ],
      ask: { question: `What’s behind our Net Cash Burn for ${month}?`, about: about(run, burn.main) },
      more: '/forecast',
    },
    {
      id: 'mrr',
      title: 'MRR',
      ...mrr,
      upIsGood: true,
      plain: `Recurring revenue from active subscriptions at the end of ${month}.`,
      technical: 'Monthly Recurring Revenue (MRR)',
      maths: [
        {
          formula: 'MRR = each active subscription’s monthly value, added up on the month’s last day',
          steps: [
            { label: `MRR, ${month}`, figure: mrr.main },
            { label: `Active customers, ${month}`, figure: at('active_customers') },
          ],
        },
      ],
      ask: { question: `What’s behind our MRR for ${month}?`, about: about(run, mrr.main) },
      more: '/revenue',
    },
  ];
}
