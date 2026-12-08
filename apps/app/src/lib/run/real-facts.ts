import 'server-only';
/**
 * S9 piece G · A real company's facts, on the server, from the read API (rule 6: the screens look them up).
 *
 * - `statuses` (S9.6.1): the read API's `resultStatus` rule run over the run already loaded, for the figures
 *   the cards show; only the ones that aren't final are kept ("Small grey tag under it", Arnav, 2 Dec 2026).
 * - `evidence` (S9.6.2): `runEvidence`, the rows behind the run, for the trust line.
 * - `since` (S9.2.1): `sinceLastRun`, the two newest runs compared.
 * - `landed` (S9.6.4): `readLanded`, the newest money in.
 * - `alerts` (the redesign, step 7): `readOpenItems`, what the checks on the books found.
 *
 * Each read is extra: if one fails, its piece is left out and the numbers still show.
 */
import {
  readLanded,
  resultStatus,
  runEvidence,
  sinceLastRun,
  type EngineReadSource,
  type EngineRunInfo,
  type RunPairSource,
  type SavedResult,
} from '@stratiq/db/engine-runs';
import { readOpenItems } from '@stratiq/db/action-items';
import type { Db } from '@stratiq/db';
import { statusKey, type HonestState, type RunFacts, type SavedRun } from '@stratiq/mock-run';
import { dayLong } from '@stratiq/ui/nova';
import { alertFact } from '@/lib/alerts/alerts';

/** The saved run's own details, as the read API names them. */
export function runInfoOf(run: SavedRun): EngineRunInfo {
  return {
    id: run.meta.run_id,
    companyId: run.company.company_id,
    createdAt: run.meta.created_at,
    trigger: run.meta.trigger,
    status: run.meta.status,
    asOf: run.company.data_as_of || null,
    dataVersion: run.meta.data_version,
    rulesVersion: run.meta.rules_version,
    assumptionsVersion: run.meta.assumptions_version,
    inputHash: run.meta.input_hash || null,
    resultCount: run.results.length,
  };
}

/** A read source over the run already in memory: no second trip to the database for the status rule. */
function memorySource(run: SavedRun): EngineReadSource {
  const rows: SavedResult[] = run.results.map((r) => ({
    metric: r.metric,
    period: r.period,
    scenario: r.scenario,
    value: r.value,
    unit: r.unit,
    label: r.label,
  }));
  return {
    async latestRun() {
      return runInfoOf(run);
    },
    async results(_companyId, _runId, f) {
      return rows.filter(
        (r) =>
          (f.metric === undefined || r.metric === f.metric) &&
          (f.metricPrefix === undefined || r.metric.startsWith(f.metricPrefix)) &&
          (f.period === undefined || r.period === f.period) &&
          (f.scenario === undefined || r.scenario === f.scenario),
      );
    },
    async sourcePage() {
      return null;
    },
    async sourceRows() {
      return [];
    },
    async runSourceIds() {
      return [];
    },
  };
}

/** The monthly figures the cards show (Home and Cash Forecast), every saved month. */
const MONTHLY = ['net_cash_burn', 'mrr', 'gross_burn', 'cash_burn', 'operating_net_burn', 'cash_month_end'];
/** The "today" figures the cards show. */
const TODAY: [string, string][] = [
  ['available_cash', ''],
  ['projected_runway_months_from_now', 'base'],
  ['projected_runway_month', 'base'],
  // ADR-0101: the runway card leads with this month when Base never runs out.
  ['cash_flow_positive_month', 'base'],
  ['current_runway_months', ''],
];

export async function runStatuses(
  run: SavedRun,
  options: { now: string; lastSyncedAt: string },
): Promise<Record<string, HonestState>> {
  const source = memorySource(run);
  const info = runInfoOf(run);
  const keys = [
    ...run.results
      .filter((r) => r.scenario === '' && MONTHLY.includes(r.metric))
      .map((r) => ({ metric: r.metric, period: r.period, scenario: '' })),
    ...TODAY.map(([metric, scenario]) => ({ metric, period: 'as-of', scenario })),
  ];
  const out: Record<string, HonestState> = {};
  for (const key of keys) {
    const status = await resultStatus(source, info, key, options);
    if (status && status.state !== 'final')
      out[statusKey(key.metric, key.period, key.scenario)] = status.state;
  }
  return out;
}

export interface RealFactsReads {
  source: EngineReadSource;
  pairs: RunPairSource;
  db: Db;
  /** The newest finished sync (ISO), or '' when none. */
  lastSyncedAt: string;
  now: string;
  /** The company's time zone, for "yesterday". */
  timeZone: string;
  onError: (where: string, error: unknown) => void;
}

/** The calendar day of an ISO time in a time zone: 'YYYY-MM-DD'. */
function dayIn(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

/**
 * The earlier run's day, as words, against today in the company's time zone: "earlier today", "yesterday", or
 * its date ("Thu, 26 Nov 2026") when it was longer ago (Arnav, 2 Dec 2026: "naming that run's day").
 */
export function previousWhen(previousCreatedAt: string, now: string, timeZone: string): string {
  const today = dayIn(now, timeZone);
  const then = dayIn(previousCreatedAt, timeZone);
  if (then === today) return 'earlier today';
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return then === d.toISOString().slice(0, 10) ? 'yesterday' : dayLong(then);
}

/** Fills a real run's G facts. Each read that fails leaves its piece out. */
export async function withRealFacts(run: SavedRun, reads: RealFactsReads): Promise<SavedRun> {
  const facts: RunFacts = { ...run.facts };
  const info = runInfoOf(run);
  const attempt = async <T>(where: string, read: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await read();
    } catch (error) {
      reads.onError(where, error);
      return undefined;
    }
  };
  const [statuses, evidence, since, landed, alerts] = await Promise.all([
    attempt('statuses', () =>
      runStatuses(run, { now: reads.now, lastSyncedAt: reads.lastSyncedAt || reads.now }),
    ),
    attempt('evidence', () => runEvidence(reads.source, info)),
    attempt('since', () => sinceLastRun(reads.source, reads.pairs, info.companyId)),
    attempt('landed', () => readLanded(reads.db, info.companyId, run.company.data_as_of)),
    attempt('alerts', () => readOpenItems(reads.db, info.companyId)),
  ]);
  if (statuses) facts.statuses = statuses;
  if (evidence)
    facts.evidence = {
      quickbooks_rows: evidence.quickbooksRows,
      stripe_rows: evidence.stripeRows,
      stripe_invoices: evidence.stripeInvoices,
      synced_at: reads.lastSyncedAt,
    };
  if (since !== undefined)
    facts.since =
      since === null
        ? null
        : {
            previous_when: previousWhen(since.previousCreatedAt, reads.now, reads.timeZone),
            previous_as_of: since.previousAsOf,
            previous_created_at: since.previousCreatedAt,
            changes: since.changes,
          };
  if (alerts) facts.alerts = alerts.map(alertFact);
  if (landed) facts.landed = landed;
  // A failed read leaves the panel out, rather than saying nothing landed.
  else facts.landed_unread = true;
  return { ...run, facts };
}
