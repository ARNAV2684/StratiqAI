/**
 * S8.4.4, S8.4.5 · One engine run for one company: read its cleaned rows (the loader, S8.1.3), work out
 * every number once (`computeCore`), and save the run with all its results and their sources.
 *
 * A run that fails is saved too, with its reason and no results. The latest run screens read is the
 * newest one that succeeded (`latest_engine_run`), so a failure keeps the previous run. The High item a
 * failure raises comes in S13 (Arnav, 29 Nov 2026: "Record it now, alert in S13"). If a run can't be
 * saved at all, the error goes up and the job is retried; after the last retry the job saves it as a
 * failed run (`recordRunThatCouldNotBeSaved`; Arnav, 29 Nov: "Save it as a failed run").
 */
import { createHash } from 'node:crypto';
import {
  RULES_VERSION,
  computeCore,
  coreResultRows,
  type CoreRun,
  type CustomInputs,
  type EngineInputs,
  type IsoDate,
  type ResultRow,
} from '@stratiq/engine';
import type { LoadedInputs } from './load';

/**
 * What started a run: a sync (first load, nightly, "Refresh now"), a change Stripe or QuickBooks sent
 * during the day (`webhook`; Arnav, 30 Nov 2026: "Its own label"), a saved Custom change (S10), or by
 * hand. The same list is the `engine_runs.trigger` check in the migrations and `RunTrigger` in the run
 * contract (`packages/mock-run`, which adds `mock`).
 */
export const ENGINE_RUN_TRIGGERS = [
  'first_load',
  'nightly',
  'refresh',
  'webhook',
  'custom_saved',
  'manual',
] as const;
export type EngineRunTrigger = (typeof ENGINE_RUN_TRIGGERS)[number];

/** Asks for one engine run of a company. */
export const ENGINE_RUN_EVENT = 'engine/run.requested';

/** The `engine/run.requested` event: sent after every successful sync (Arnav, 29 Nov 2026: "straight away"). */
export interface EngineRunRequest {
  companyId: string;
  /** What asked for it; a request without one is a manual run. */
  trigger?: EngineRunTrigger;
  /** Who asked, for the job's log (`quickbooks-nightly-sync`). */
  reason?: string;
}

/** The event a sync sends when it has finished: one engine run, named after the sync. */
export function engineRunRequested(
  source: 'quickbooks' | 'stripe',
  companyId: string,
  kind: 'first_load' | 'nightly' | 'refresh',
): { name: typeof ENGINE_RUN_EVENT; data: EngineRunRequest } {
  return { name: ENGINE_RUN_EVENT, data: { companyId, trigger: kind, reason: `${source}-${kind}-sync` } };
}

/**
 * The run after a change Stripe or QuickBooks sent during the day (Arnav, 30 Nov 2026: "Yes, with the
 * 2-minute wait"): the engine job gathers requests for 2 minutes per company, so a burst of changes
 * makes one run.
 */
export function engineRunAfterChange(
  source: 'quickbooks' | 'stripe',
  companyId: string,
): { name: typeof ENGINE_RUN_EVENT; data: EngineRunRequest } {
  return { name: ENGINE_RUN_EVENT, data: { companyId, trigger: 'webhook', reason: `${source}-change` } };
}

/** The run a finished sync asks for: named after the sync, or after the change that started it. */
export function engineRunAfterSync(
  source: 'quickbooks' | 'stripe',
  request: { companyId: string; kind: 'first_load' | 'nightly' | 'refresh'; cause?: 'change' },
): { name: typeof ENGINE_RUN_EVENT; data: EngineRunRequest } {
  return request.cause === 'change'
    ? engineRunAfterChange(source, request.companyId)
    : engineRunRequested(source, request.companyId, request.kind);
}

/** The run's trigger. Event data arrives untyped, so anything not on the list counts as manual. */
export function triggerOf(request: { companyId?: unknown; trigger?: unknown }): EngineRunTrigger {
  return ENGINE_RUN_TRIGGERS.find((t) => t === request.trigger) ?? 'manual';
}

/** The assumptions a run uses (L13, L14), saved with it beside the rules version. */
export const ASSUMPTIONS_VERSION = 'L13-L14';

/** The company's latest saved what-if (S10): its version and the engine's Custom inputs. */
export interface SavedWhatIf {
  version: number;
  inputs: CustomInputs;
}

/** `L13-L14`, or `L13-L14+custom.v3` when the run redrew saved what-if version 3 (assumptions.md, "Versions"). */
export function assumptionsVersionFor(whatIf: SavedWhatIf | null): string {
  return whatIf === null ? ASSUMPTIONS_VERSION : `${ASSUMPTIONS_VERSION}+custom.v${whatIf.version}`;
}

/** A run as it is saved (`save_engine_run`). */
export interface EngineRunRecord {
  companyId: string;
  trigger: EngineRunTrigger;
  status: 'succeeded' | 'failed';
  asOf: IsoDate | null;
  dataVersion: string;
  rulesVersion: string;
  assumptionsVersion: string;
  /** SHA-256 of the inputs; null when they were never read. */
  inputHash: string | null;
  /** Why it failed, in words; null when it succeeded. */
  error: string | null;
  results: ResultRow[];
}

export interface EngineRunDeps {
  load(companyId: string): Promise<LoadedInputs | null>;
  /** The company's latest saved what-if, redrawn on every run (Arnav: "Redraw on new numbers"); null if none. */
  savedWhatIf(companyId: string): Promise<SavedWhatIf | null>;
  /** Saves the run with its results, all or nothing; returns its ID. */
  save(run: EngineRunRecord): Promise<string>;
}

export type EngineRunOutcome =
  | { status: 'succeeded'; runId: string; results: number }
  | { status: 'failed'; runId: string; error: string }
  | { status: 'skipped'; reason: string };

/** JSON with every object's keys in order, so the same rows always give the same text. */
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value !== null && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}

/** A fingerprint of the inputs: two runs on the same rows have the same one. */
export function inputFingerprint(inputs: EngineInputs): string {
  return createHash('sha256').update(stableJson(inputs)).digest('hex');
}

/**
 * The reason a run failed: where it failed and the kind of error. Members can read it, and an error's
 * own message can quote a figure or a date, so only this job's own messages (`engine.load: …`,
 * `engine.save: …`, which name a table and a database code, never a value) are kept in full.
 */
function reason(stage: string, error: unknown): string {
  if (error instanceof Error && /^engine\.(load|save): /.test(error.message))
    return `${stage}: ${error.message}`.slice(0, 2000);
  return `${stage} (${error instanceof Error ? error.name : 'unknown error'})`;
}

export async function runEngineForCompany(
  deps: EngineRunDeps,
  request: { companyId: string; trigger: EngineRunTrigger },
): Promise<EngineRunOutcome> {
  const { companyId, trigger } = request;
  let base = { companyId, trigger, rulesVersion: RULES_VERSION, assumptionsVersion: ASSUMPTIONS_VERSION };
  const fail = async (
    error: string,
    asOf: IsoDate | null,
    dataVersion: string,
    inputHash: string | null = null,
  ) => ({
    status: 'failed' as const,
    error,
    runId: await deps.save({ ...base, status: 'failed', asOf, dataVersion, inputHash, error, results: [] }),
  });

  let loaded: LoadedInputs | null;
  try {
    loaded = await deps.load(companyId);
  } catch (error) {
    return fail(reason('Reading the books', error), null, '');
  }
  if (!loaded) return { status: 'skipped', reason: 'no data has been loaded yet' };

  const asOf = loaded.inputs.company.data_as_of;
  const inputHash = inputFingerprint(loaded.inputs);
  // The saved what-if is chart only: if it can't be read or worked out, the real numbers are saved
  // without its line (as if none were saved), never held back by it.
  let whatIf: SavedWhatIf | null = null;
  try {
    whatIf = await deps.savedWhatIf(companyId);
  } catch {
    whatIf = null;
  }
  let results: ResultRow[];
  try {
    let core: CoreRun;
    try {
      core = computeCore(loaded.inputs, { asOf, ...(whatIf === null ? {} : { custom: whatIf.inputs }) });
    } catch (error) {
      if (whatIf === null) throw error;
      whatIf = null;
      core = computeCore(loaded.inputs, { asOf });
    }
    // The what-if reaches only its own line (`custom`); every other number is the same as without it.
    results = coreResultRows(core);
    base = { ...base, assumptionsVersion: assumptionsVersionFor(core.custom === null ? null : whatIf) };
  } catch (error) {
    return fail(reason('Working out the numbers', error), asOf, loaded.dataVersion, inputHash);
  }

  const runId = await deps.save({
    ...base,
    status: 'succeeded',
    asOf,
    dataVersion: loaded.dataVersion,
    inputHash,
    error: null,
    results,
  });
  return { status: 'succeeded', runId, results: results.length };
}

/**
 * After the job's last retry: the run could not be saved at all (the database refused it), so a failed
 * run is saved in its place, with the reason, for S13's alert. If even this fails, the job's log has it.
 */
export async function recordRunThatCouldNotBeSaved(
  deps: Pick<EngineRunDeps, 'save'>,
  request: { companyId: string; trigger: EngineRunTrigger },
  error: unknown,
): Promise<string> {
  const message = reason('Saving the run', error);
  return deps.save({
    companyId: request.companyId,
    trigger: request.trigger,
    status: 'failed',
    asOf: null,
    dataVersion: '',
    rulesVersion: RULES_VERSION,
    assumptionsVersion: ASSUMPTIONS_VERSION,
    inputHash: null,
    error: message,
    results: [],
  });
}
