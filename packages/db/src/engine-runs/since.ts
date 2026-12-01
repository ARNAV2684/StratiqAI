/**
 * S9.2.1 (S9 piece G) · "Since yesterday": the run-to-run diff, a read next to the read API (S9's plan, flaw 1:
 * screens can't work it out). Arnav, 2 Dec 2026: "Latest vs the one before" and "Top 3 changes".
 *
 * Compares the company's two newest successful runs (a saved what-if isn't an update) on four numbers:
 * Available Cash today, projected runway (Base), and Net Cash Burn and MRR for the newer run's last whole month,
 * read in both runs. A change is the newer saved value minus
 * the older one; this read is the one place it is worked out (S12.6.1 reuses it for the morning brief). The
 * biggest changes come first, by their share of the earlier value; at most three; none when nothing moved.
 *
 * Reads with the signed-in person's client on the server, so only the person's own company's runs come back.
 */
import type { Db } from '../types';
import { DbError } from '../queries/accounts';
import { runMonths, type EngineReadSource, type EngineRunInfo } from './read';

export type SinceMetric = 'available_cash' | 'projected_runway_months_from_now' | 'net_cash_burn' | 'mrr';

export interface SinceChange {
  metric: SinceMetric;
  period: string;
  unit: 'cents' | 'count';
  before: number | null;
  after: number | null;
  /** after − before; null when one side isn't saved as a number (runway past the 24-month forecast). */
  change: number | null;
}

export interface SinceLastRun {
  /** The earlier run's data date and when it was saved, so the screen can name its day. */
  previousAsOf: string | null;
  previousCreatedAt: string;
  changes: SinceChange[];
}

export interface RunPairSource {
  /** The company's newest successful runs, newest first (at most two are used). */
  newestRuns(companyId: string): Promise<EngineRunInfo[]>;
}

const TOP = 3;

/** The month a monthly figure is compared on: the newer run's last whole month, in both runs. */
async function lastWholeMonth(source: EngineReadSource, run: EngineRunInfo): Promise<string> {
  const months = await runMonths(source, run);
  return months.complete[months.complete.length - 1] ?? '';
}

async function valueOf(
  source: EngineReadSource,
  run: EngineRunInfo,
  metric: SinceMetric,
  month: string,
): Promise<{ period: string; value: number | null }> {
  const monthly = metric === 'net_cash_burn' || metric === 'mrr';
  const period = monthly ? month : 'as-of';
  const scenario = metric === 'projected_runway_months_from_now' ? 'base' : '';
  const found = await source.results(run.companyId, run.id, { metric, period, scenario });
  return { period, value: found[0]?.value ?? null };
}

/** Bigger first: a change past the forecast (no number), then by |change| ÷ |before|, compared without rounding. */
function bigger(a: SinceChange, b: SinceChange): number {
  if (a.change === null || b.change === null) return a.change === null ? (b.change === null ? 0 : -1) : 1;
  const wa = Math.abs(a.before ?? 0);
  const wb = Math.abs(b.before ?? 0);
  if (wa === 0 || wb === 0) return wa === 0 ? (wb === 0 ? 0 : -1) : 1;
  return Math.abs(b.change) * wa - Math.abs(a.change) * wb;
}

export async function sinceLastRun(
  source: EngineReadSource,
  pairs: RunPairSource,
  companyId: string,
): Promise<SinceLastRun | null> {
  const [newer, older] = await pairs.newestRuns(companyId);
  if (!newer || !older || newer.companyId !== companyId || older.companyId !== companyId) return null;
  const metrics: SinceMetric[] = [
    'available_cash',
    'projected_runway_months_from_now',
    'net_cash_burn',
    'mrr',
  ];
  // Both runs are read on the newer run's last whole month: a month closing between the two runs is not a
  // change "since yesterday" (it's the month-over-month change, which the insight cards already show).
  const month = await lastWholeMonth(source, newer);
  const changes: SinceChange[] = [];
  for (const metric of metrics) {
    const [b, a] = await Promise.all([
      valueOf(source, older, metric, month),
      valueOf(source, newer, metric, month),
    ]);
    if (a.value === b.value) continue;
    // Only runway may be missing on one side (past the 24-month forecast); a missing cash, burn or MRR figure
    // (the older run doesn't have that month) is no change to report.
    if (metric !== 'projected_runway_months_from_now' && (a.value === null || b.value === null)) continue;
    changes.push({
      metric,
      period: a.period,
      unit: metric === 'projected_runway_months_from_now' ? 'count' : 'cents',
      before: b.value,
      after: a.value,
      change: a.value === null || b.value === null ? null : a.value - b.value,
    });
  }
  return {
    previousAsOf: older.asOf,
    previousCreatedAt: older.createdAt,
    changes: changes.sort(bigger).slice(0, TOP),
  };
}

/** The company's two newest successful runs, read with the signed-in person's client (the table's policy). */
export function supabaseRunPairs(db: Db): RunPairSource {
  return {
    async newestRuns(companyId) {
      const { data, error } = await db
        .from('engine_runs')
        .select(
          'id, company_id, created_at, trigger, status, as_of, data_version, rules_version, assumptions_version, input_hash, result_count',
        )
        .eq('company_id', companyId)
        .eq('status', 'succeeded')
        // A saved what-if (S10) is a full run on the same data, not a new update to compare with.
        .neq('trigger', 'custom_saved')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(2);
      if (error) throw new DbError('newestEngineRuns', error.code, 'the read failed');
      return (data ?? []).map((row) => ({
        id: row.id,
        companyId: row.company_id,
        createdAt: row.created_at,
        trigger: row.trigger,
        status: 'succeeded' as const,
        asOf: row.as_of,
        dataVersion: row.data_version,
        rulesVersion: row.rules_version,
        assumptionsVersion: row.assumptions_version,
        inputHash: row.input_hash,
        resultCount: row.result_count,
      }));
    },
  };
}
