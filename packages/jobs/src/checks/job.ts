/**
 * S13.1.4 · When the checks run, and what they do then. Inngest wiring is in `functions/checks.ts`;
 * this file is the plain logic, so every path is tested without Inngest.
 *
 * The checks run when the engine run job or a sync job finishes (Inngest's own `function.finished`
 * event). Each sync that succeeds asks for an engine run (nightly, "Refresh now", first load, a change),
 * so every one of them reaches the checks through the same engine run. A failed sync starts no engine
 * run, so the end of every sync also runs the two connection rules.
 *
 * - Engine run succeeded: every rule, on that run (its ID from the job's own result). If a newer good
 *   run already exists, this one is old news and is skipped: the newer one's checks count.
 * - Engine run failed and saved: `engine_run_failed` only, with that run.
 * - Engine run that could not be saved (the job crashed; its last retry saves it as failed): the
 *   newest run, by the company in the original request.
 * - A sync, failed or not: the two connection rules.
 */
import type { EngineReadSource } from '@stratiq/db/engine-runs';
import { runChecks } from './index';
import {
  loadAfterFailedRun,
  loadAfterGoodRun,
  loadAfterSync,
  type CheckFacts,
  type LoadedChecks,
} from './load';
import { reconcile, type ItemChanges, type ListedItem } from './reconcile';

/** Where the list lives (`action_items`). */
export interface ActionItemStore {
  /** The company's open and dismissed items. */
  liveItems(companyId: string): Promise<ListedItem[]>;
  /** Opens, refreshes and resolves items; `runId` is the run the findings came from (null after a sync). */
  apply(companyId: string, changes: ItemChanges, at: { runId: string | null; now: string }): Promise<void>;
}

export interface ChecksJobDeps {
  facts: CheckFacts;
  engine: EngineReadSource;
  store: ActionItemStore;
}

/** What finished, read from Inngest's `function.finished` event. */
export type Finished =
  | { kind: 'engine-run'; runId: string; status: 'succeeded' | 'failed' }
  | { kind: 'engine-run-unsaved'; companyId: string | null }
  | { kind: 'engine-run-skipped' }
  | { kind: 'sync'; syncRunId: string | null; companyId: string | null }
  | { kind: 'other' };

/** Function IDs as Inngest names them: the app's ID, then the function's. */
export const ENGINE_RUN_FUNCTION = 'stratiqai-engine-run';
export const SYNC_FUNCTIONS = ['stratiqai-stripe-data-sync', 'stratiqai-quickbooks-sync'] as const;

const record = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

/** The company in the request that started the job, if the event carries it (a fallback only). */
function requestCompany(data: Record<string, unknown>): string | null {
  return str(record(record(data.event)?.data)?.companyId);
}

/** Reads the finished event. Its data is untyped JSON, so every field is checked. */
export function readFinished(data: unknown): Finished {
  const d = record(data);
  if (!d) return { kind: 'other' };
  const fn = str(d.function_id);
  const result = record(d.result);
  if (fn === ENGINE_RUN_FUNCTION) {
    if (!result) return { kind: 'engine-run-unsaved', companyId: requestCompany(d) };
    const runId = str(result.runId);
    if ((result.status === 'succeeded' || result.status === 'failed') && runId)
      return { kind: 'engine-run', runId, status: result.status };
    return { kind: 'engine-run-skipped' };
  }
  if (fn !== null && (SYNC_FUNCTIONS as readonly string[]).includes(fn))
    return { kind: 'sync', syncRunId: str(result?.syncRunId), companyId: requestCompany(d) };
  return { kind: 'other' };
}

export type ChecksOutcome =
  | { status: 'checked'; companyId: string; opened: number; refreshed: number; resolved: number }
  | { status: 'skipped'; reason: string };

/** Runs the checks for what finished and brings the company's list in line. */
export async function runChecksJob(
  deps: ChecksJobDeps,
  finished: Finished,
  now: string,
): Promise<ChecksOutcome> {
  const load = { facts: deps.facts, engine: deps.engine };
  let companyId: string;
  let runId: string | null = null;
  let loaded: LoadedChecks | null;

  switch (finished.kind) {
    case 'engine-run': {
      const run = await deps.facts.run(finished.runId);
      if (!run) return { status: 'skipped', reason: 'the run is not saved' };
      companyId = run.companyId;
      runId = run.id;
      if (run.status === 'succeeded') {
        const newest = await deps.engine.latestRun(companyId);
        if (newest && newest.id !== run.id && Date.parse(newest.createdAt) > Date.parse(run.createdAt))
          return { status: 'skipped', reason: 'a newer good run exists' };
        loaded = await loadAfterGoodRun(load, companyId, run.id, now);
      } else loaded = await loadAfterFailedRun(load, companyId, run.id, now);
      break;
    }
    case 'engine-run-unsaved':
      if (finished.companyId === null) return { status: 'skipped', reason: 'no company in the request' };
      companyId = finished.companyId;
      loaded = await loadAfterFailedRun(load, companyId, null, now);
      break;
    case 'sync': {
      const fromRun = finished.syncRunId === null ? null : await deps.facts.syncCompany(finished.syncRunId);
      const company = fromRun ?? finished.companyId;
      if (company === null) return { status: 'skipped', reason: 'no company for the sync' };
      companyId = company;
      loaded = await loadAfterSync(load, companyId, now);
      break;
    }
    case 'engine-run-skipped':
      return { status: 'skipped', reason: 'the engine run did nothing' };
    default:
      return { status: 'skipped', reason: 'not a job the checks follow' };
  }
  if (!loaded) return { status: 'skipped', reason: 'the run could not be read' };

  const ran: ReadonlySet<string> = loaded.ran;
  // A partial pass reads only part of the facts; only the rules that ran may speak.
  const findings = runChecks(loaded.input).filter((f) => ran.has(f.rule));
  const changes = reconcile(await deps.store.liveItems(companyId), findings, ran);
  if (changes.open.length + changes.refresh.length + changes.resolve.length > 0)
    await deps.store.apply(companyId, changes, { runId, now });
  return {
    status: 'checked',
    companyId,
    opened: changes.open.length,
    refreshed: changes.refresh.length,
    resolved: changes.resolve.length,
  };
}
