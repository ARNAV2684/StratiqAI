/**
 * S10.2.1 · A trial run: while a founder drags a slider, the server works out their what-if on the company's
 * latest saved run, in memory, and returns just the what-if line. Nothing is written: a trial is not a
 * decision, so it is not in the history or the audit log (docs/engine/assumptions.md, "Trying is free").
 *
 * The figures a forecast starts from (each complete month's Income, Gross Burn, Cash Revenue, Cash Burn and
 * financing outflows, and Available Cash) are already saved by every run. The engine's own Custom forecast
 * works the line out from them, so a trial gives exactly the line a full run with the same what-if saves.
 * Screens never call the engine themselves (rule 6).
 */
import { AS_OF, computeCustomForecast, type CustomForecast, type ForecastInput } from '@stratiq/engine';
import { latestRun, type EngineReadSource } from '../engine-runs/read';
import { checkWhatIf, toCustomInputs } from './rules';

/** A saved result, as the read API returns it (scenario '' for actuals). */
interface Row {
  metric: string;
  period: string;
  scenario?: string;
  value: number | null;
}

const MONTHLY = {
  income: 'income',
  grossBurn: 'gross_burn',
  cashRevenue: 'cash_revenue',
  cashBurn: 'cash_burn',
  financingOutflows: 'financing_outflows',
} as const;

/**
 * The forecast's starting figures, read from a saved run's rows. Refuses a run whose saved months don't
 * match its month count, rather than draw a line from part of the history.
 */
export function forecastInputFromRows(asOf: string, rows: readonly Row[]): ForecastInput {
  const actual = rows.filter((r) => (r.scenario ?? '') === '');
  const value = (metric: string, period: string) =>
    actual.find((r) => r.metric === metric && r.period === period)?.value;
  const months = [
    ...new Set(actual.filter((r) => r.metric === 'income' && r.period !== AS_OF).map((r) => r.period)),
  ].sort();
  const count = value('history_months', AS_OF);
  const complete = (n: number | null | undefined): n is number => typeof n === 'number';
  const history = months.map((month) => {
    const figures = Object.fromEntries(
      Object.entries(MONTHLY).map(([key, metric]) => [key, value(metric, month)]),
    ) as Record<keyof typeof MONTHLY, number | null | undefined>;
    if (!Object.values(figures).every(complete))
      throw new Error(`The saved run is missing figures for ${month}`);
    return { month, ...(figures as Record<keyof typeof MONTHLY, number>) };
  });
  if (count !== history.length) throw new Error('The saved run is missing complete months');
  const availableCash = value('available_cash', AS_OF);
  if (!complete(availableCash)) throw new Error('The saved run has no Available Cash');
  return { asOf, availableCash, history };
}

/** The starting figures of recent runs, by run ID: a run never changes, so they never go stale. */
const FIGURES_KEPT = 200;
const figuresByRun = new Map<string, ForecastInput>();

async function startingFigures(source: EngineReadSource, companyId: string, runId: string, asOf: string) {
  const key = `${companyId}:${runId}`;
  const kept = figuresByRun.get(key);
  if (kept) return kept;
  const metrics = [...Object.values(MONTHLY), 'available_cash', 'history_months'];
  const rows = (
    await Promise.all(metrics.map((metric) => source.results(companyId, runId, { metric, scenario: '' })))
  ).flat();
  const figures = forecastInputFromRows(asOf, rows);
  if (figuresByRun.size >= FIGURES_KEPT) figuresByRun.delete(figuresByRun.keys().next().value!);
  figuresByRun.set(key, figures);
  return figures;
}

export type TrialResult =
  { ok: true; runId: string; asOf: string; line: CustomForecast | null } | { ok: false; problems: string[] };

/**
 * Works out a what-if on the company's latest saved run. The what-if is checked against the list of what
 * may change first; anything outside it is refused and nothing is worked out. `line` is null when the run
 * has no complete month to start from. Everyone in the company may try one (only saving needs an owner or
 * admin); the caller's rights decide which company's run the source can read.
 */
export async function trialRun(
  source: EngineReadSource,
  companyId: string,
  whatIf: unknown,
): Promise<TrialResult> {
  const checked = checkWhatIf(whatIf);
  if (!checked.ok) return checked;
  const run = await latestRun(source, companyId);
  if (run === null || run.asOf === null)
    return { ok: false, problems: ['There are no saved numbers to try a what-if on yet.'] };
  const figures = await startingFigures(source, companyId, run.id, run.asOf);
  return {
    ok: true,
    runId: run.id,
    asOf: run.asOf,
    line: computeCustomForecast(figures, toCustomInputs(checked.change)),
  };
}
