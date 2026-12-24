/**
 * The redesign, step 7 · The monthly investor update (Board Report), drafted from a saved run: its headline,
 * numbers, paragraphs and the two charts' points. The practice company and real companies get the same words.
 *
 * Pure: every figure is a saved row, looked up and written in words; nothing is worked out (rule 6). A sentence
 * whose rows the run doesn't hold is left out, and a paragraph with nothing to say comes back empty.
 */
import { HEALTH_RED_MONTHS } from '@stratiq/engine';
import { AS_OF, findResult, seriesOf, type SavedRun, type Scenario } from '@stratiq/mock-run';
import { bp, cents, count, monthCount, monthLong } from '@stratiq/ui/nova';
import { signedRate } from '@/lib/forecast/case-assumption';
import { cappedNote } from '@/lib/forecast/rate-used';
import {
  IF_GROWTH,
  cancelledCustomers,
  cashFlowPositiveMonth,
  lastsWholeForecast,
} from '@/lib/format/month-words';
import { previousMonth } from '@/lib/shell/date-range';

export interface ReportNumber {
  label: string;
  value: string;
  /** Lines under the number: when it's from, and the month before. */
  notes: string[];
}

export interface ReportPoint {
  month: string;
  cents: number;
}

export interface BoardUpdate {
  headline: string;
  short: string;
  numbers: ReportNumber[];
  /** The latest months of MRR, oldest first. */
  mrr: ReportPoint[];
  /** Cash at the month's end, then the base case, up to the month it runs out; `out` is that month. */
  cash: { points: ReportPoint[]; out: string | null } | null;
  well: string;
  hard: string;
  /** What moved, from the run's saved insights. */
  changes: { title: string; movers: { name: string; change: string }[] }[];
  /** How far apart revenue and MRR are, when the run's own check says it's more than expected. */
  gap: string | null;
}

const MRR_MONTHS = 10;
const MOVERS = 3;

/** '31 October 2026' for '2026-10': the month's last day, a date, not a figure. */
function lastDayLong(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${new Date(Date.UTC(y, m, 0)).getUTCDate()} ${monthLong(month)}`;
}

const join = (sentences: (string | false | null)[]): string => sentences.filter(Boolean).join(' ');

/** The update for `month` ('YYYY-MM'), or null when the run holds neither MRR nor cash for it. */
export function boardUpdate(run: SavedRun, month: string, digits = 2): BoardUpdate | null {
  const v = (metric: string, period = month, scenario: Scenario = ''): number | null => {
    const row = findResult(run, metric, period, scenario);
    return row && row.unit !== 'unavailable' ? row.value : null;
  };
  const before = previousMonth(month);
  const [name, beforeName] = [monthLong(month), monthLong(before)];

  const [mrr, mrrBefore] = [v('mrr'), v('mrr', before)];
  const [customers, customersBefore] = [v('active_customers'), v('active_customers', before)];
  const cash = v('cash_month_end');
  const burn = v('net_cash_burn');
  const [costs, costsBefore] = [v('gross_burn'), v('gross_burn', before)];
  const arr = v('arr');
  if (mrr === null && cash === null) return null;

  const growth = v('mrr_growth');
  const nobodyLeft = v('customer_churn_rate') === 0 && customers !== null && customers > 0;

  // How long the money lasts, on the base case.
  const outMonth = v('projected_runway_month', AS_OF, 'base');
  const months = v('projected_runway_months_from_now', AS_OF, 'base');
  const positive = cashFlowPositiveMonth(run, 'base');
  const whole = lastsWholeForecast(run, 'base');
  const known = positive !== null || whole || outMonth !== null;

  const was = (value: number | null, words: (n: number) => string) =>
    value === null ? [] : [`${beforeName}: ${words(value)}`];
  const numbers: (ReportNumber | null)[] = [
    mrr === null ? null : { label: 'MRR', value: cents(mrr), notes: [name, ...was(mrrBefore, cents)] },
    customers === null
      ? null
      : {
          label: 'Paying customers',
          value: count(customers),
          notes: [`at the end of ${name}`, ...was(customersBefore, count)],
        },
    cash === null ? null : { label: 'Cash in the bank', value: cents(cash), notes: [lastDayLong(month)] },
    burn === null ? null : { label: 'Net Cash Burn', value: cents(burn), notes: [name] },
    arr === null ? null : { label: 'ARR', value: cents(arr), notes: ['MRR × 12'] },
    positive !== null
      ? {
          label: 'Runway',
          value: '24+ months',
          notes: [IF_GROWTH, `cash-flow positive by ${monthLong(positive)}`],
        }
      : whole
        ? { label: 'Runway', value: '24+ months', notes: [IF_GROWTH] }
        : months !== null && outMonth !== null
          ? {
              label: 'Runway',
              value: monthCount(months),
              notes: [IF_GROWTH, `money runs out ${monthLong(outMonth)}`],
            }
          : null,
  ];

  const headline =
    growth === null || mrr === null
      ? `How ${name} went`
      : growth === 0
        ? `MRR held steady in ${name}${nobodyLeft ? ', and nobody left' : ''}.`
        : `MRR ${growth > 0 ? 'grew' : 'fell'} ${bp(Math.abs(growth))} in ${name}${nobodyLeft && growth > 0 ? ', and nobody left' : ''}.`;

  const short = join([
    cash !== null && `We ended ${name} with ${cents(cash)} in the bank.`,
    mrr !== null &&
      (mrrBefore === null
        ? `MRR was ${cents(mrr)}.`
        : mrr === mrrBefore
          ? `MRR was ${cents(mrr)}, the same as in ${beforeName}.`
          : `MRR was ${cents(mrr)}, ${mrr > mrrBefore ? 'up' : 'down'} from ${cents(mrrBefore)} in ${beforeName}.`),
    costs !== null &&
      (costsBefore === null
        ? `It cost ${cents(costs)} to run the company.`
        : `It cost ${cents(costs)} to run the company, against ${cents(costsBefore)} in ${beforeName}.`),
    known &&
      `If past growth continues, the money lasts ${
        positive !== null
          ? `24+ months: we turn cash-flow positive by ${monthLong(positive)}`
          : whole
            ? '24+ months'
            : `${months === null ? '' : `${monthCount(months)}, `}until ${monthLong(outMonth)}`
      }.`,
  ]);

  const added = v('new_mrr');
  const grew = v('expansion_mrr');
  const biggest = v('top_customer_concentration');
  const upfront = run.results
    .filter(
      (r) => r.period === month && r.metric.startsWith('good_news_annual_cash_forward:') && r.label !== '',
    )
    .sort((a, b) => Number(b.value) - Number(a.value))[0];
  const well = join([
    customers !== null &&
      customersBefore !== null &&
      customers > customersBefore &&
      `Paying customers went from ${count(customersBefore)} to ${count(customers)}.`,
    added !== null && added > 0 && `New customers added ${cents(added)} of MRR.`,
    grew !== null && grew > 0 && `Customers we already had added ${cents(grew)}.`,
    nobodyLeft && 'Nobody cancelled.',
    biggest !== null && biggest > 0 && `Our biggest customer is ${bp(biggest)} of MRR.`,
    upfront
      ? `${upfront.label}’s annual plan brought ${cents(upfront.value)} of cash forward.`
      : costs !== null &&
        costsBefore !== null &&
        costs < costsBefore &&
        `It cost less to run the company than in ${beforeName}.`,
  ]);

  const lost = v('churned_mrr');
  const revenueRate = v('growth_revenue_raw', AS_OF, 'base');
  const costRate = v('growth_cost_raw', AS_OF, 'base');
  const cancelled = cancelledCustomers(run);
  const hard = join([
    lost !== null && lost > 0 && `Cancellations took ${cents(lost)} of MRR in ${name}.`,
    cancelled &&
      `Winning back or replacing the ${monthLong(cancelled.period)} cancellations comes first, and deciding on the next hires with runway in view.`,
    costs !== null &&
      costsBefore !== null &&
      costs > costsBefore &&
      `It cost more to run the company than in ${beforeName}.`,
    burn !== null &&
      burn > 0 &&
      (revenueRate !== null && costRate !== null
        ? `Revenue growth averages ${signedRate(revenueRate, digits)} a month against ${signedRate(costRate, digits)} for spending, and we still used ${cents(burn)} of cash in ${name}.`
        : `We used ${cents(burn)} of cash in ${name}.`),
    burn !== null && burn > 0 && revenueRate !== null && costRate !== null && cappedNote(run, 'base', digits),
    months !== null &&
      positive === null &&
      !whole &&
      months < HEALTH_RED_MONTHS &&
      `${monthCount(months)} isn’t long: slowing our spending or raising is the choice in front of us.`,
  ]);

  const points = (metric: string, scenario: Scenario): ReportPoint[] =>
    seriesOf(run, metric, scenario).flatMap((r) =>
      r.value === null ? [] : [{ month: r.period, cents: r.value }],
    );
  const ahead = points('forecast_ending_cash', 'base').filter((p) => p.month > month);
  const dry = ahead.findIndex((p) => p.cents <= 0);
  const path = dry < 0 ? ahead : ahead.slice(0, dry + 1);

  const changes = (['spending', 'revenue'] as const).flatMap((area) => {
    const insight = run.facts.insights.find((i) => i.area === area);
    if (!insight || insight.movers.length === 0) return [];
    return [
      {
        title: `${area === 'spending' ? 'Spending' : 'MRR'}, ${insight.in_flight ? `${monthLong(insight.period)} so far` : monthLong(insight.period)} against ${monthLong(insight.previous_period)}`,
        movers: insight.movers
          .slice(0, MOVERS)
          .map((m) => ({ name: m.name, change: cents(m.change, { sign: true }) })),
      },
    ];
  });

  const apart = v('revenue_check_gap');
  return {
    headline,
    short,
    numbers: numbers.filter((n): n is ReportNumber => n !== null),
    mrr: points('mrr', '')
      .filter((p) => p.month <= month)
      .slice(-MRR_MONTHS),
    cash:
      cash === null || path.length === 0
        ? null
        : { points: [{ month, cents: cash }, ...path], out: dry < 0 ? null : path.at(-1)!.month },
    well,
    hard,
    changes,
    gap: v('revenue_check_warn') === 1 && apart !== null ? cents(apart) : null,
  };
}

/** One part of the update as it stands on the page, the founder's own changes included. */
export interface EmailPart {
  title: string;
  lines: string[];
}

/** The update as a plain email. A part with nothing in it (no ask yet) is left out. */
export function emailText(subject: string, headline: string, parts: readonly EmailPart[]): string {
  const body = parts
    .map((p) => ({ title: p.title, lines: p.lines.map((l) => l.trim()).filter(Boolean) }))
    .filter((p) => p.lines.length > 0)
    .map((p) => [p.title, ...p.lines].join('\n'));
  return [`Subject: ${subject}`, headline, ...body].join('\n\n');
}
