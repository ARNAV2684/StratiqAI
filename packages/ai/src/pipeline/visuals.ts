import { describeMetric } from '../facts/catalogue';
import { formatCents, formatFact } from '../facts/format';
import { isNumberFact, type Fact, type FactPack } from '../facts/types';
import { outOfCash } from '../run/reader';

/**
 * The pictures an answer comes with (Arnav, 5 Dec 2026: "We want it in perfect format, like it should be in
 * columns or in visualizations … the founder is someone who doesn't understand financial terms"). Built by
 * fixed rules from what this question read, like the tiles: every figure is a saved fact, written in the
 * number checker's own format. Nothing here works a number out; a bar's length only draws a saved value.
 *
 * - `series`: a month-by-month figure (`get_series`), drawn as a bar chart;
 * - `bars`: what moved a figure from the month before, or what makes it up (`get_drivers`), as bars;
 * - `scenarios`: Base, Best and Worst side by side (`get_scenarios`), as a table with a runway bar;
 * - `compare`: a hire tried on the forecast against Base without it (`try_hire`).
 */

export interface SeriesPoint {
  /** "Nov '24". */
  label: string;
  value: number;
  /** "$34,844.86". */
  display: string;
  /** A forecast month in the second year: less certain. */
  lower?: boolean;
}

export interface BarRow {
  label: string;
  /** The saved amount; the sign gives the direction of a change. */
  value: number;
  /** "$3,500", or "up $554.81" for a change. */
  display: string;
  direction?: 'up' | 'down';
}

export interface ScenarioRow {
  /** "Base", "Best", "Worst", "Custom". */
  name: string;
  /** "Runs out in November 2027", "24+ months if past growth continues" (Base) or "Out of cash now". */
  outcome: string;
  /** "13 months", or null when it lasts past the forecast. */
  months: string | null;
  /** The months, for the bar's length (24 when it lasts past the forecast). */
  monthsValue: number;
  /** "0.5% a month". */
  revenueGrowth?: string;
  costGrowth?: string;
}

export interface CompareRow {
  label: string;
  outcome: string;
  months: string | null;
  monthsValue: number;
}

export type AnswerVisual =
  | { kind: 'series'; title: string; term?: string; scenario: Fact['scenario']; points: SeriesPoint[] }
  | { kind: 'bars'; title: string; rows: BarRow[] }
  | { kind: 'scenarios'; title: string; rows: ScenarioRow[] }
  | { kind: 'compare'; title: string; rows: CompareRow[] };

/** A visual with the ids of the facts it shows: those count as said, like a tile's. */
export interface BuiltVisual {
  visual: AnswerVisual;
  factIds: string[];
}

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2024-11" → "Nov '24". */
export function shortMonth(month: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(month);
  if (!m) return month;
  return `${SHORT[Number(m[2]) - 1] ?? m[2]} '${m[1]!.slice(2)}`;
}

const FORECAST_MONTHS = 24;
const MAX_BARS = 10;
const SCENARIO_NAME: Record<string, string> = {
  base: 'Base',
  best: 'Best',
  worst: 'Worst',
  custom: 'Custom',
};

function monthOf(f: Fact): string | null {
  if (f.period.kind === 'month' || f.period.kind === 'forecast_month') return f.period.month;
  return null;
}

function seriesOf(pack: FactPack): BuiltVisual | null {
  const points = pack.facts.filter((f) => isNumberFact(f) && monthOf(f) !== null);
  if (points.length < 3) return null;
  const info = describeMetric(points[0]!.metric);
  return {
    visual: {
      kind: 'series',
      title: info.label,
      ...(info.term ? { term: info.term } : {}),
      scenario: points[0]!.scenario,
      points: points.map((f) => ({
        label: shortMonth(monthOf(f)!),
        value: isNumberFact(f) ? f.value : 0,
        display: formatFact(f),
        ...(f.confidence === 'lower' ? { lower: true } : {}),
      })),
    },
    factIds: points.map((f) => f.id),
  };
}

function driversOf(pack: FactPack): BuiltVisual[] {
  const out: BuiltVisual[] = [];
  const compared = pack.facts.find((f) => f.metric.endsWith('.drivers.compared_to'));
  const base = compared?.metric.split('.')[0] ?? pack.facts[0]?.metric.split('.')[0] ?? '';
  const named = describeMetric(base).term ?? describeMetric(base).label;
  const movers: BarRow[] = [];
  const parts: BarRow[] = [];
  const moverIds: string[] = [];
  const partIds: string[] = [];
  for (let i = 1; ; i++) {
    const name = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.name`));
    if (!name) break;
    const label = name.unit === 'text' ? name.value : formatFact(name);
    const delta = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.delta`));
    const current = pack.facts.find((f) => f.metric.endsWith(`.driver.${i}.current`));
    if (delta && isNumberFact(delta)) {
      movers.push({
        label,
        value: delta.value,
        display: `${delta.value >= 0 ? 'up' : 'down'} ${formatCents(Math.abs(delta.value))}`,
        direction: delta.value >= 0 ? 'up' : 'down',
      });
      moverIds.push(name.id, delta.id);
    } else if (current && isNumberFact(current)) {
      parts.push({ label, value: current.value, display: formatFact(current) });
      partIds.push(name.id, current.id);
    }
  }
  if (movers.length > 0)
    out.push({
      visual: {
        kind: 'bars',
        title: `What moved ${named}${compared ? ` since ${formatFact(compared)}` : ''}`,
        rows: movers.slice(0, MAX_BARS),
      },
      factIds: moverIds,
    });
  if (parts.length > 0)
    out.push({
      visual: { kind: 'bars', title: `What makes up ${named}`, rows: parts.slice(0, MAX_BARS) },
      factIds: partIds,
    });
  return out;
}

/** Base's assumption, said on Base and on a hire tried on Base's rates; Best and Worst hold one month's pace. */
const IF_GROWTH = ' if past growth continues';

function runwayRow(
  name: string,
  month: Fact | undefined,
  months: Fact | undefined,
  positive?: Fact,
  { ifGrowth = '', outNow = false }: { ifGrowth?: string; outNow?: boolean } = {},
): Omit<ScenarioRow, 'revenueGrowth' | 'costGrowth'> {
  if (month && months && isNumberFact(months)) {
    const n = `${formatFact(months)} ${months.value === 1 ? 'month' : 'months'}`;
    return { name, outcome: `Runs out in ${formatFact(month)}`, months: n, monthsValue: months.value };
  }
  if (outNow) return { name, outcome: 'Out of cash now', months: null, monthsValue: 0 };
  // Past the forecast, with the month it turns cash-flow positive when the engine saved one (ADR-0101).
  return {
    name,
    outcome: `${FORECAST_MONTHS}+ months${ifGrowth}${positive ? `: cash-flow positive by ${formatFact(positive)}` : ''}`,
    months: null,
    monthsValue: FORECAST_MONTHS,
  };
}

function scenariosOf(pack: FactPack): BuiltVisual | null {
  const rows: ScenarioRow[] = [];
  const ids: string[] = [];
  for (const s of ['base', 'best', 'worst', 'custom'] as const) {
    const of = (metric: string) => pack.facts.find((f) => f.metric === metric && f.scenario === s);
    const runway = of('projected_runway_months_from_now');
    const month = of('projected_runway_month');
    const positive = of('cash_flow_positive_month');
    const rev = of('growth_revenue_raw');
    const cost = of('growth_cost_raw');
    if (!rev && !runway) continue;
    rows.push({
      ...runwayRow(SCENARIO_NAME[s]!, month, runway, positive, {
        ifGrowth: s === 'base' ? IF_GROWTH : '',
        outNow: outOfCash(pack, `projected_runway_month (${s})`),
      }),
      ...(rev ? { revenueGrowth: `${formatFact(rev)} a month` } : {}),
      ...(cost ? { costGrowth: `${formatFact(cost)} a month` } : {}),
    });
    for (const f of [runway, month, positive, rev, cost]) if (f) ids.push(f.id);
  }
  if (rows.length < 2) return null;
  return { visual: { kind: 'scenarios', title: 'Your forecasts side by side', rows }, factIds: ids };
}

function hireOf(pack: FactPack): BuiltVisual | null {
  const of = (metric: string, scenario = 'custom') =>
    pack.facts.find((f) => f.metric === metric && f.scenario === scenario);
  const people = of('hire_trial.people');
  const month = of('hire_trial.projected_runway_month');
  const months = of('hire_trial.projected_runway_months_from_now');
  const positive = of('hire_trial.cash_flow_positive_month');
  const baseMonth = of('projected_runway_month', 'base');
  const baseMonths = of('projected_runway_months_from_now', 'base');
  const basePositive = of('cash_flow_positive_month', 'base');
  if (!people || (!baseMonth && !baseMonths && !basePositive)) return null;
  const without = runwayRow('Without the hire (Base)', baseMonth, baseMonths, basePositive, {
    ifGrowth: IF_GROWTH,
  });
  const withHire = runwayRow('With the hire', month, months, positive, {
    ifGrowth: IF_GROWTH,
    outNow: outOfCash(pack, 'hire_trial.projected_runway_month'),
  });
  const ids = [people, month, months, positive, baseMonth, baseMonths, basePositive]
    .filter((f): f is Fact => !!f)
    .map((f) => f.id);
  return {
    visual: {
      kind: 'compare',
      title: 'Your runway with and without the hire',
      rows: [
        {
          label: without.name,
          outcome: without.outcome,
          months: without.months,
          monthsValue: without.monthsValue,
        },
        {
          label: withHire.name,
          outcome: withHire.outcome,
          months: withHire.months,
          monthsValue: withHire.monthsValue,
        },
      ],
    },
    factIds: ids,
  };
}

/**
 * The two runways a runway answer gives (`get_metric`): if past growth continues (Base), and at today's burn, each
 * as a bar against the 24 months forecast.
 */
const RUNWAYS_TITLE = 'How long the money lasts';

function runwaysOf(pack: FactPack): BuiltVisual | null {
  const base = (metric: string) => pack.facts.find((f) => f.metric === metric && f.scenario === 'base');
  const projected = base('projected_runway_months_from_now');
  const month = base('projected_runway_month');
  const positive = base('cash_flow_positive_month');
  const current = pack.facts.find((f) => f.metric === 'current_runway_months' && f.scenario === 'actual');
  if ((!projected && !positive) || !current || !isNumberFact(current)) return null;
  const trends = runwayRow('If past growth continues (Base)', month, projected, positive, {
    outNow: outOfCash(pack, 'projected_runway_month'),
  });
  return {
    visual: {
      kind: 'compare',
      title: RUNWAYS_TITLE,
      rows: [
        {
          label: trends.name,
          outcome: trends.outcome,
          months: trends.months,
          monthsValue: trends.monthsValue,
        },
        {
          label: 'At today’s burn',
          outcome: 'If spending and income stay as they are now',
          months: formatFact(current),
          // months × 100 in the run; only the bar's length uses it.
          monthsValue: current.value / 100,
        },
      ],
    },
    factIds: [projected, month, positive, current].filter((f): f is Fact => !!f).map((f) => f.id),
  };
}

/** The visuals for the packs this question read, in the order they were read. */
export function visualsFor(packs: FactPack[]): BuiltVisual[] {
  const out: BuiltVisual[] = [];
  for (const p of packs) {
    if (p.tool === 'get_metric') {
      // One `get_metric` call reads one figure: the runways are drawn once, from every figure read, at the
      // first runway read.
      if (out.some((b) => b.visual.title === RUNWAYS_TITLE)) continue;
      const metrics = packs.filter((x) => x.tool === 'get_metric');
      const v = runwaysOf({ ...p, facts: metrics.flatMap((x) => x.facts) });
      if (v) out.push(v);
    } else if (p.tool === 'get_series') {
      const v = seriesOf(p);
      if (v) out.push(v);
    } else if (p.tool === 'get_drivers') out.push(...driversOf(p));
    else if (p.tool === 'get_scenarios') {
      const v = scenariosOf(p);
      if (v) out.push(v);
    } else if (p.tool === 'try_hire') {
      const v = hireOf(p);
      if (v) out.push(v);
    }
  }
  return out;
}
