import { describeMetric } from '../facts/catalogue';
import { factId } from '../facts/types';
import type { DateFact, Fact, NumberFact, Period, RunStamp, Scenario, TextFact } from '../facts/types';
import type { MetricRow, RunHeader } from '../run/types';
import { cleanDataText } from '../safety/redact';

/** Turning saved rows into facts. Nothing here changes a value: it only labels and stamps it. */

export function stampOf(run: RunHeader): RunStamp {
  return {
    runId: run.runId,
    rulesVersion: run.rulesVersion,
    dataAsOf: run.dataAsOf,
    lastSyncedAt: run.lastSyncedAt,
    runKind: run.kind,
  };
}

interface Extra {
  period?: Period;
  scenario?: Scenario;
  label?: string;
  term?: string;
  rowsRef?: string;
  rowId?: string;
  confidence?: 'normal' | 'lower';
  toDate?: true;
  /** The label holds a name from the books: the fact is marked as quoted data (SEC5.A). */
  quotedData?: true;
}

const NONE: Period = { kind: 'none' };

function base(run: RunHeader, metric: string, x: Extra) {
  const period = x.period ?? NONE;
  const scenario = x.scenario ?? 'actual';
  const d = describeMetric(metric);
  return {
    id: factId(run.runId, metric, scenario, period),
    metric,
    label: cleanDataText(x.label ?? d.label),
    ...((x.term ?? d.term) ? { term: x.term ?? d.term } : {}),
    period,
    scenario,
    source: {
      runId: run.runId,
      from: metric,
      ...(x.rowsRef ? { rowsRef: x.rowsRef } : {}),
      ...(x.rowId ? { rowId: x.rowId } : {}),
    },
    ...(x.confidence ? { confidence: x.confidence } : {}),
    ...(x.toDate ? { toDate: true as const } : {}),
    ...(x.quotedData ? { quotedData: true as const } : {}),
  };
}

export function numberFact(
  run: RunHeader,
  metric: string,
  unit: NumberFact['unit'],
  value: number,
  x: Extra = {},
): NumberFact {
  return { ...base(run, metric, x), unit, value };
}

export function dateFact(run: RunHeader, metric: string, value: string, x: Extra = {}): DateFact {
  return { ...base(run, metric, x), unit: 'date', value };
}

/**
 * Text from the customer's data. Always marked as quoted data (S11.7.1), and any key, token, card or
 * bank number in it removed before it can reach a model (S11.7.2), and any web address (SEC5.A).
 * `ours`: a sentence our own fixed rules wrote around that data.
 */
export function textFact(
  run: RunHeader,
  metric: string,
  value: string,
  x: Extra & { ours?: true } = {},
): TextFact {
  return {
    ...base(run, metric, x),
    unit: 'text',
    value: cleanDataText(value),
    quotedData: true,
    ...(x.ours ? { ours: true as const } : {}),
  };
}

export function factFromMetricRow(run: RunHeader, row: MetricRow): Fact {
  const x: Extra = {
    period: row.period,
    scenario: row.scenario,
    ...(row.rowsRef ? { rowsRef: row.rowsRef } : {}),
    ...(row.confidence ? { confidence: row.confidence } : {}),
    ...(row.toDate ? { toDate: true as const } : {}),
  };
  if (row.unit === 'date') return dateFact(run, row.metric, String(row.value), x);
  return numberFact(run, row.metric, row.unit, Number(row.value), x);
}

/** The fixed numbers of the rules version, as facts, so "24-month forecast" can be said. */
export function ruleFacts(run: RunHeader): Fact[] {
  const r = run.rules;
  const f = (name: string, unit: NumberFact['unit'], value: number, label: string) =>
    numberFact(run, `rules.${name}`, unit, value, { label, term: 'rule' });
  return [
    f('forecast_horizon_months', 'count', r.forecastHorizonMonths, 'how many months the forecast covers'),
    f('average_window_months', 'count', r.averageWindowMonths, 'the months in the average burn'),
    f('projection_base_months', 'count', r.projectionBaseMonths, 'the months the forecast starts from'),
    f('growth_cap_early', 'ppm', r.growthCapEarlyPpm, 'the monthly growth cap for the first year'),
    f('growth_cap_late', 'ppm', r.growthCapLatePpm, 'the monthly growth cap for the second year'),
    f('lower_confidence_from_month', 'count', r.lowerConfidenceFromMonth, 'the first lower-confidence month'),
    f('duplicate_window_days', 'count', r.duplicateWindowDays, 'the window for look-alike records, in days'),
    f('months_per_year', 'count', r.monthsPerYear, 'months in a year, for annual plans'),
    f('top_customers_counted', 'count', r.topCustomersCounted, 'customers in the top-customer measure'),
    f(
      'revenue_mismatch_threshold',
      'bp',
      r.revenueMismatchThresholdBp,
      'the gap that flags a revenue mismatch',
    ),
  ];
}
