/**
 * What Home shows from the practice run (S2.7.1, S2.7.2, S2.7.6): the real product's pieces on a practice
 * company's books, so visitors see the product rather than a screenshot. Read on the server, so only these
 * few facts reach the browser, not the whole run.
 *
 * Lookups only: every figure is the run's own value (rule 6, import wall "screens never calculate").
 */
import { AS_OF, findResult, practiceRun as run, seriesOf } from '@stratiq/mock-run';
import { monthCount, monthLong, type CashCallsRecord, type CashPoint, type Case } from '@stratiq/ui/nova';

const points = (metric: string, scenario: '' | Case = ''): CashPoint[] =>
  seriesOf(run, metric, scenario).map((r) => ({ month: r.period, cents: r.value ?? 0 }));

function caseFacts(c: Case) {
  const status = run.results.find(
    (r) => r.metric.startsWith('projected_runway_status:') && r.scenario === c && r.value === 1,
  );
  const month = findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null;
  const lasts = status?.metric === 'projected_runway_status:more_than_24_months';
  // ADR-0101: the case lasts the forecast and turns cash-flow positive in this month.
  const positive =
    status?.metric === 'projected_runway_status:cash_flow_positive'
      ? (findResult(run, 'cash_flow_positive_month', AS_OF, c)?.value ?? null)
      : null;
  const n = findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null;
  // The app's words (apps/app/src/lib/format/month-words.ts): only Base follows past growth.
  const how = c === 'base' ? ' if past growth continues' : '';
  return {
    month,
    n,
    lasts,
    positive,
    /** "lasts 12 months if past growth continues (until October 2027)", or "lasts 24+ months". */
    lastsWords:
      positive !== null
        ? `lasts 24+ months${how} (cash-flow positive by ${monthLong(positive)})`
        : lasts
          ? `lasts 24+ months${how}`
          : `lasts ${monthCount(n)}${how} (until ${monthLong(month)})`,
  };
}

/** The three months up to the one Nova talks about, as QuickBooks' profit and loss would show them. */
function pnl() {
  const last = run.facts.tiles.net_cash_burn!.period;
  const months = seriesOf(run, 'expenses')
    .map((r) => r.period)
    .filter((p) => p <= last)
    .slice(-3);
  const line = (metric: string) => {
    const s = new Map(seriesOf(run, metric).map((r) => [r.period, r.value]));
    return months.map((m) => s.get(m) ?? null);
  };
  return {
    months,
    rows: [
      { label: 'Income', values: line('income'), total: true },
      { label: 'Cost of goods sold', values: line('cogs') },
      { label: 'Expenses', values: line('expenses') },
      { label: 'Net income', values: line('net_income'), total: true },
    ],
  };
}

/** Nova's cash calls (S8.8.1): the run's own score, and every call it saved, newest first. */
function track(): CashCallsRecord {
  const at = (metric: string, period: string) => findResult(run, metric, period)?.value ?? null;
  return {
    hits: at('track_record_hits', AS_OF),
    calls: at('track_record_calls', AS_OF),
    items: seriesOf(run, 'track_record_hit')
      .map(({ period, value }) => ({
        month: period,
        projectedCents: at('track_record_projected_cash', period),
        actualCents: at('track_record_actual_cash', period),
        hit: value === null ? null : value === 1,
      }))
      .reverse(),
  };
}

export function homeFacts() {
  const f = run.facts;
  const hire = f.what_ifs.find(
    (w) => w.people === 2 && w.cost_each === 1_000_000 && w.start_month === '2027-01',
  );
  return {
    company: run.company.name,
    cases: { base: caseFacts('base'), best: caseFacts('best'), worst: caseFacts('worst') },
    history: points('cash_month_end').slice(-12),
    paths: {
      base: points('forecast_ending_cash', 'base'),
      best: points('forecast_ending_cash', 'best'),
      worst: points('forecast_ending_cash', 'worst'),
    },
    danger: f.runway_danger_cents,
    tiles: [f.tiles.cash!, f.tiles.net_cash_burn!, f.tiles.mrr!, f.tiles.current_runway!],
    trust: f.trust,
    reading: f.reading,
    top: f.actions.find((a) => a.priority === 'high' && a.kind === 'problem') ?? null,
    revenue: f.insights.find((i) => i.area === 'revenue')!,
    spending: f.insights.find((i) => i.area === 'spending')!,
    memory: f.memories.find((m) => m.origin === 'you_told_me')!,
    track: track(),
    hire: hire ?? null,
    pnl: pnl(),
  };
}

export type HomeFacts = ReturnType<typeof homeFacts>;
