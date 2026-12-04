/**
 * S12.8.2 · Prediction vs outcome: each saved what-if's call set against what happened since (S12 chunk E).
 *
 * When a founder saves a what-if, the Decision Lab keeps Nova's prediction and the run made at the save
 * (S10.6.3): that run's what-if line forecasts the cash at the end of each coming month. Later runs close
 * those months with the bank's own month-end cash. This read pairs the two, month by month. Nothing is
 * stored (chosen under Arnav's 4 Dec 2026 rule: "worked out on read from saved runs"), so it always follows
 * the newest run.
 *
 * Nothing new is worked out (rule 6): both numbers are saved ones, the what-if line's `forecast_ending_cash`
 * of the save run and `cash_month_end` of the latest run, paired by month. `close` is the engine's own
 * track-record rule (`withinTenPercent`, S8.8.1: within 10%, exactly 10% counts), so decisions and the
 * track record use one yardstick. A month with a missing number on either side is left out.
 *
 * Reads take the signed-in person's client (the tables' policies decide), and every query names the company;
 * a row of another company is dropped even if one came back (S10's reads and the engine read API do both).
 * Failures name the read and the database's code, never a value.
 */
import { withinTenPercent } from '@stratiq/engine';
import { decisionReads, type Prediction, type SavedPrediction } from '../decisions';
import { supabaseEngineReadSource, type EngineReadSource, type EngineRunInfo } from '../engine-runs';
import type { Db } from '../types';

/** One month closed since the save: what the what-if line said, and what the bank held. */
export interface CashCheck {
  /** `YYYY-MM`. */
  month: string;
  /** The save run's what-if line: its cash at the end of `month`. */
  predictedCents: number;
  /** The latest run: the bank's cash at the end of `month`. */
  actualCents: number;
  /** Within 10% of what happened (the engine's track-record rule). */
  close: boolean;
}

export interface DecisionOutcome {
  decisionEventId: string;
  occurredAt: string;
  /** The founder's reason: quoted data. */
  reason: string;
  prediction: Prediction;
  /** The run made at the save, whose what-if line the checks read. */
  saveRunId: string;
  /** The latest run the checks come from; null when the save run is still the latest (too early). */
  laterRun: { id: string; asOf: string | null } | null;
  /** Each month closed since the save that the what-if line forecast, oldest first. Empty = too early. */
  checks: CashCheck[];
}

/** At most this many saved what-ifs are checked at once (S10's page size). */
export const OUTCOMES_MAX = 20;

/** What the outcomes read with; `decisionOutcomes(db)` builds it from the person's client. */
export interface OutcomeSources {
  predictions(companyId: string, page: { limit?: number }): Promise<SavedPrediction[]>;
  customSeries(
    companyId: string,
    runId: string,
  ): Promise<{ months: { metric: string; period: string; value: number | null }[] }>;
  engine: Pick<EngineReadSource, 'latestRun' | 'results'>;
}

const MONTH = /^\d{4}-\d{2}$/;

/** The latest run's month-end cash, by month (closed months only: the engine saves no other). */
async function bankCash(
  engine: OutcomeSources['engine'],
  run: EngineRunInfo,
  companyId: string,
): Promise<Map<string, number>> {
  const rows = await engine.results(companyId, run.id, { metric: 'cash_month_end' });
  const out = new Map<string, number>();
  for (const r of rows)
    if (r.metric === 'cash_month_end' && MONTH.test(r.period) && typeof r.value === 'number')
      out.set(r.period, r.value);
  return out;
}

/** Each saved what-if's call against what happened since, newest first. */
export async function outcomesFrom(
  sources: OutcomeSources,
  companyId: string,
  page: { limit?: number } = {},
): Promise<DecisionOutcome[]> {
  if (!companyId) throw new Error('outcomes need the signed-in company');
  const limit = Math.min(OUTCOMES_MAX, Math.max(1, Math.trunc(page.limit ?? OUTCOMES_MAX) || 1));
  const predictions = await sources.predictions(companyId, { limit });
  if (predictions.length === 0) return [];
  const latest = await sources.engine.latestRun(companyId);
  const bank =
    latest && latest.companyId === companyId ? await bankCash(sources.engine, latest, companyId) : null;

  // One read of a save run's what-if line, however many saved what-ifs share that run.
  const lines = new Map<string, ReturnType<OutcomeSources['customSeries']>>();
  const lineOf = (runId: string) => {
    let line = lines.get(runId);
    if (line === undefined) {
      line = sources.customSeries(companyId, runId);
      lines.set(runId, line);
    }
    return line;
  };

  const out: DecisionOutcome[] = [];
  for (const p of predictions) {
    const base = {
      decisionEventId: p.decisionEventId,
      occurredAt: p.occurredAt,
      reason: p.reason,
      prediction: p.prediction,
      saveRunId: p.engineRunId,
    };
    if (!latest || bank === null || latest.id === p.engineRunId) {
      out.push({ ...base, laterRun: null, checks: [] });
      continue;
    }
    const line = await lineOf(p.engineRunId);
    const checks = line.months
      .filter((m) => m.metric === 'forecast_ending_cash' && MONTH.test(m.period))
      .flatMap((m): CashCheck[] => {
        const actual = bank.get(m.period);
        if (typeof m.value !== 'number' || actual === undefined) return [];
        return [
          {
            month: m.period,
            predictedCents: m.value,
            actualCents: actual,
            close: withinTenPercent(m.value, actual),
          },
        ];
      })
      .sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0));
    out.push({ ...base, laterRun: { id: latest.id, asOf: latest.asOf }, checks });
  }
  return out;
}

/** The outcomes read, as the signed-in person (pass their client, never the server's own). */
export function decisionOutcomes(db: Db) {
  const decisions = decisionReads(db);
  const sources: OutcomeSources = {
    predictions: (companyId, page) => decisions.predictions(companyId, page),
    customSeries: (companyId, runId) => decisions.customSeries(companyId, runId),
    engine: supabaseEngineReadSource(db),
  };
  return {
    /** Each saved what-if's call against what happened since, newest first, at most `OUTCOMES_MAX`. */
    async list(companyId: string, page: { limit?: number } = {}): Promise<{ outcomes: DecisionOutcome[] }> {
      return { outcomes: await outcomesFrom(sources, companyId, page) };
    },
  };
}

export type DecisionOutcomes = ReturnType<typeof decisionOutcomes>;
