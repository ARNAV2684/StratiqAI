/**
 * The back-test report (S8.5.3): the results tables of docs/engine/backtest.md, worked out from a
 * back-test, so a test can check the page says exactly what the engine says. Test-only.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Backtest } from '../backtest';
import type { ProjectedRunway, ScenarioName } from '../forecast';
import { REPO_ROOT } from './load-fixtures';

/** The practice company's back-test: 6 months before its as-of date (19 Nov 2026). */
export const PRACTICE_BACKTEST = { pastAsOf: '2026-05-19', asOf: '2026-11-19' } as const;

const START = '<!-- backtest-results:start -->';
const END = '<!-- backtest-results:end -->';
const SCENARIO_ORDER: readonly ScenarioName[] = ['worst', 'base', 'best'];
const TITLE: Record<ScenarioName, string> = { worst: 'Worst', base: 'Base', best: 'Best' };
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `$1,234.56`, `−$1,234.56`. */
export function dollars(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${cents < 0 ? '−' : ''}$${whole}.${String(abs % 100).padStart(2, '0')}`;
}
const percent = (bp: number | null) => (bp === null ? 'n/a' : `${(bp / 100).toFixed(2)}%`);
const monthName = (m: string) => `${MONTH[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const runwayText = (r: ProjectedRunway) =>
  r.status === 'out_of_cash_now'
    ? 'out of cash now'
    : r.status === 'more_than_24_months'
      ? 'more than 24 months'
      : r.status === 'cash_flow_positive'
        ? 'cash-flow positive, never runs out'
        : `runs out in ${monthName(r.month!)} (month ${r.monthsFromNow})`;

/** Every row of every results table, as cells, in page order (headings included). */
export function backtestTables(bt: Backtest): { heading: string; rows: string[][] }[] {
  const figures = (pick: 'cashRevenue' | 'cashBurn' | 'endingCash', extra: boolean) => [
    [
      'Month',
      ...SCENARIO_ORDER.map((s) => TITLE[s]),
      'What happened',
      ...(extra ? ['Between Worst and Best'] : []),
    ],
    ...bt.months.map((m) => [
      monthName(m.month),
      ...SCENARIO_ORDER.map((s) => dollars(m.forecast[s][pick])),
      dollars(m.actual[pick]),
      ...(extra ? [m.withinRange ? 'yes' : 'no'] : []),
    ]),
  ];
  const tables = [
    { heading: 'Month-end cash', rows: figures('endingCash', true) },
    { heading: 'Money in (Cash Revenue)', rows: figures('cashRevenue', false) },
    { heading: 'Money out (Cash Burn)', rows: figures('cashBurn', false) },
  ];
  if (bt.summary)
    tables.push({
      heading: 'How far off, on average',
      rows: [
        ['Scenario', 'Money in', 'Money out', 'Month-end cash', 'Month-end cash, mean gap'],
        ...SCENARIO_ORDER.map((s) => {
          const x = bt.summary![s];
          return [
            TITLE[s],
            percent(x.cashRevenueErrorBp),
            percent(x.cashBurnErrorBp),
            percent(x.endingCashErrorBp),
            dollars(x.meanEndingCashGapCents),
          ];
        }),
      ],
    });
  if (bt.projectedRunway)
    tables.push({
      heading: 'Projected runway',
      rows: [
        ['Scenario', `Said on ${bt.pastAsOf}`, `Says on ${bt.asOf}`],
        ...SCENARIO_ORDER.map((s) => [
          TITLE[s],
          runwayText(bt.projectedRunway!.then[s]),
          runwayText(bt.projectedRunway!.now[s]),
        ]),
      ],
    });
  return tables;
}

/** The results as markdown, to paste between the page's markers (prettier then aligns the tables). */
export function backtestMarkdown(bt: Backtest): string {
  const out: string[] = [START, ''];
  for (const t of backtestTables(bt)) {
    out.push(`### ${t.heading}`, '');
    t.rows.forEach((r, i) => {
      out.push(`| ${r.join(' | ')} |`);
      if (i === 0) out.push(`| ${r.map(() => '---').join(' | ')} |`);
    });
    out.push('');
  }
  out.push(`${bt.monthsWithinRange} of ${bt.months.length} months ended between Worst and Best.`, '', END);
  return out.join('\n');
}

/** What the engine says, cell by cell: the tables' headings and rows, and the range sentence. */
export function renderBacktestReport(bt: Backtest): string[][] {
  return [
    ...backtestTables(bt).flatMap((t) => [[`### ${t.heading}`], ...t.rows]),
    [`${bt.monthsWithinRange} of ${bt.months.length} months ended between Worst and Best.`],
  ];
}

/** What docs/engine/backtest.md says between its markers, cell by cell (alignment ignored). */
export function readBacktestReport(): string[][] {
  const text = readFileSync(join(REPO_ROOT, 'docs', 'engine', 'backtest.md'), 'utf8').replace(/\r\n/g, '\n');
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start < 0 || end < start) throw new Error('docs/engine/backtest.md has no results markers');
  return text
    .slice(start + START.length, end)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && !/^\|[\s:|-]+\|$/.test(l))
    .map((l) =>
      l.startsWith('|')
        ? l
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim())
        : [l],
    );
}
