/**
 * S10 chunk E (S10.3.2, S10.6.1, S10.6.5) · What the scenarios page shows for a what-if, from trial runs only.
 *
 * Every figure here is the engine's (`trialRun`, `@stratiq/db/decisions`), worked out in memory on the company's
 * latest saved run; nothing is saved and nothing is added up on the page (rule 6). The runway waterfall is one
 * trial per step, each step adding one kind of change to the one before (growth, then caps, then hires), so
 * each bar is where the engine lands with that much of the what-if. "Today" is the trial with no change, which
 * is Base by the engine's own rule (rules.md section 11; chunk C proves a trial equals the saved line).
 *
 * The only arithmetic is the waterfall's label: the whole months one step moves the bar, from two of the
 * engine's own month counts (the practice facts' hire waterfall did the same; S2.6.15).
 */
import { trialRun } from '@stratiq/db/decisions';
import type { EngineReadSource } from '@stratiq/db/engine-runs';
import type { CustomForecast } from '@stratiq/engine';
import type { RateKind, RateUsed } from '@/lib/forecast/rate-used';

/** One bar of the runway waterfall, months × 100 (the shape `RunwayWaterfall` draws). */
export interface WhatIfBar {
  label: string;
  from: number;
  to: number;
  kind: 'total' | 'up' | 'down';
  text: string;
}

export interface WhatIfRunway {
  status: 'runs_out' | 'cash_flow_positive' | 'more_than_24_months' | 'out_of_cash_now';
  /** `YYYY-MM`, when it runs out. */
  month: string | null;
  /** Forecast months until it runs out, when it does. */
  monthsFromNow: number | null;
}

export interface WhatIfHireNote {
  people: number;
  monthlyCostCents: number;
  startMonth: string;
  startsBeforeForecast: boolean;
  startsAfterForecast: boolean;
}

export interface WhatIfView {
  ok: true;
  asOf: string;
  runId: string;
  /** The what-if's line: each forecast month's ending cash. */
  months: { month: string; endingCash: number }[];
  runway: WhatIfRunway;
  lowest: { cents: number; month: string };
  cashFlowPositiveMonth: string | null;
  /** The same with no change: today's Base, worked out the same way. */
  today: WhatIfRunway;
  hires: WhatIfHireNote[];
  waterfall: WhatIfBar[];
  /** The growth the engine used, and the rate asked for before the caps. */
  rates: Record<RateKind, RateUsed>;
}

export type WhatIfAnswer = WhatIfView | { ok: false; problems: string[] };

/** The 24 forecast months: a runway past them counts as 24 on the waterfall, and reads "24+". */
const HORIZON = 24;

/** One rate of the line: as asked, in the first forecast month, and in the thirteenth. */
const rateOf = (line: CustomForecast, kind: RateKind): RateUsed => {
  const used = (i: number) => line.months[i]![kind === 'revenue' ? 'revenueRate' : 'costRate'].used;
  return { raw: line.rates[kind].raw ?? used(0), first: used(0), later: used(12) };
};

const runwayOf = (line: CustomForecast): WhatIfRunway => ({
  status: line.projectedRunway.status,
  month: line.projectedRunway.month,
  monthsFromNow: line.projectedRunway.monthsFromNow,
});

/**
 * Where a runway sits on the waterfall, in whole months, and what's written on its bar. A line that never
 * runs out, cash-flow positive (ADR-0101) or not, lasts the whole forecast: it sits at 24 and reads "24+".
 */
function months(runway: WhatIfRunway): { n: number; text: string } {
  if (runway.status === 'more_than_24_months' || runway.status === 'cash_flow_positive')
    return { n: HORIZON, text: `${HORIZON}+` };
  if (runway.status === 'out_of_cash_now') return { n: 0, text: '0' };
  return { n: runway.monthsFromNow ?? 0, text: String(runway.monthsFromNow ?? 0) };
}

const MINUS = '−';

/** The steps of a what-if, each with only the inputs given so far (the input key a screen sends). */
function steps(whatIf: Record<string, unknown>): { label: string; input: Record<string, unknown> }[] {
  const pick = (keys: string[]) =>
    Object.fromEntries(
      keys.filter((k) => whatIf[k] !== null && whatIf[k] !== undefined).map((k) => [k, whatIf[k]]),
    );
  const rates = pick(['revenueGrowthPpm', 'costGrowthPpm']);
  const caps = pick(['capFirstYearPpm', 'capSecondYearPpm']);
  const hires = Array.isArray(whatIf.hires) && whatIf.hires.length > 0 ? { hires: whatIf.hires } : {};
  const out: { label: string; input: Record<string, unknown> }[] = [];
  let sofar: Record<string, unknown> = {};
  for (const [label, part] of [
    ['Growth', rates],
    ['Caps', caps],
    ['Hires', hires],
  ] as const) {
    if (Object.keys(part).length === 0) continue;
    sofar = { ...sofar, ...part };
    out.push({ label, input: sofar });
  }
  return out;
}

/** The waterfall: today, each step's push up or down, then where the what-if lands. */
export function waterfallOf(
  today: WhatIfRunway,
  stepped: { label: string; runway: WhatIfRunway }[],
): WhatIfBar[] {
  const start = months(today);
  const bars: WhatIfBar[] = [{ label: 'Today', from: 0, to: start.n * 100, kind: 'total', text: start.text }];
  let at = start.n;
  for (const step of stepped) {
    const next = months(step.runway).n;
    const moved = next - at;
    bars.push({
      label: step.label,
      from: at * 100,
      to: next * 100,
      kind: moved >= 0 ? 'up' : 'down',
      text: moved === 0 ? '0' : `${moved > 0 ? '+' : MINUS}${Math.abs(moved)}`,
    });
    at = next;
  }
  const end = months(stepped.at(-1)?.runway ?? today);
  bars.push({ label: 'Result', from: 0, to: end.n * 100, kind: 'total', text: end.text });
  return bars;
}

/**
 * Works out a what-if for the scenarios page on the company's latest saved run. The what-if is checked
 * against the list of what may change (`checkWhatIf`, inside `trialRun`) before anything is worked out.
 */
export async function whatIfTrial(
  source: EngineReadSource,
  companyId: string,
  whatIf: unknown,
): Promise<WhatIfAnswer> {
  const whole = await trialRun(source, companyId, whatIf);
  if (!whole.ok) return whole;
  if (whole.line === null)
    return { ok: false, problems: ['There isn’t a complete month to start a what-if from yet.'] };
  const input = whatIf as Record<string, unknown>;
  const [today, ...stepped] = await Promise.all(
    [{ label: 'Today', input: {} }, ...steps(input)].map(async (s) => {
      const r = await trialRun(source, companyId, s.input);
      if (!r.ok || r.line === null) throw new Error('A step of a checked what-if could not be worked out');
      return { label: s.label, runway: runwayOf(r.line) };
    }),
  );
  const line = whole.line;
  return {
    ok: true,
    asOf: whole.asOf,
    runId: whole.runId,
    months: line.months.map((m) => ({ month: m.month, endingCash: m.endingCash })),
    runway: runwayOf(line),
    lowest: { cents: line.lowestBalance.cents, month: line.lowestBalance.month },
    cashFlowPositiveMonth: line.cashFlowPositiveMonth,
    today: today!.runway,
    hires: line.hires.map((h) => ({
      people: h.people,
      monthlyCostCents: h.monthlyCostCents,
      startMonth: h.startMonth,
      startsBeforeForecast: h.startsBeforeForecast,
      startsAfterForecast: h.startsAfterForecast,
    })),
    waterfall: waterfallOf(today!.runway, stepped),
    rates: { revenue: rateOf(line, 'revenue'), cost: rateOf(line, 'cost') },
  };
}
