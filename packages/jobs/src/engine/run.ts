/**
 * S8.4.4, S8.4.5 · One engine run for one company: read its cleaned rows (the loader, S8.1.3), work out
 * every number once (`computeCore`), and save the run with all its results and their sources.
 *
 * A run that fails is saved too, with its reason and no results. The latest run screens read is the
 * newest one that succeeded (`latest_engine_run`), so a failure keeps the previous run. The High item a
 * failure raises comes in S13 (Arnav, 29 Nov 2026: "Record it now, alert in S13"). If even the failed
 * run can't be saved, the error goes up and the job is retried.
 */
import { createHash } from 'node:crypto';
import {
  RULES_VERSION,
  computeCore,
  coreResultRows,
  type EngineInputs,
  type IsoDate,
  type ResultRow,
} from '@stratiq/engine';
import type { LoadedInputs } from './load';

/** What started a run: a sync (first load, nightly, "Refresh now"), a saved Custom change (S10), or by hand. */
export type EngineRunTrigger = 'first_load' | 'nightly' | 'refresh' | 'custom_saved' | 'manual';

const TRIGGERS: readonly EngineRunTrigger[] = ['first_load', 'nightly', 'refresh', 'custom_saved', 'manual'];

/** The `engine/run.requested` event: sent after every successful sync (Arnav, 29 Nov 2026: "straight away"). */
export interface EngineRunRequest {
  companyId: string;
  /** The sync kind that asked for it; anything else, or nothing, is a manual run. */
  trigger?: string;
  /** Who asked, for the job's log (`quickbooks-nightly-sync`). */
  reason?: string;
}

export function triggerOf(request: EngineRunRequest): EngineRunTrigger {
  return TRIGGERS.find((t) => t === request.trigger) ?? 'manual';
}

/** The assumptions a run uses (L13, L14), saved with it beside the rules version. */
export const ASSUMPTIONS_VERSION = 'L13-L14';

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

/** The reason a run failed, in words; never longer than the table allows. */
function reason(stage: string, error: unknown): string {
  const message = error instanceof Error ? error.message : 'an unknown error';
  return `${stage}: ${message}`.slice(0, 2000);
}

export async function runEngineForCompany(
  deps: EngineRunDeps,
  request: { companyId: string; trigger: EngineRunTrigger },
): Promise<EngineRunOutcome> {
  const { companyId, trigger } = request;
  const base = { companyId, trigger, rulesVersion: RULES_VERSION, assumptionsVersion: ASSUMPTIONS_VERSION };
  const fail = async (error: string, asOf: IsoDate | null, dataVersion: string) => ({
    status: 'failed' as const,
    error,
    runId: await deps.save({
      ...base,
      status: 'failed',
      asOf,
      dataVersion,
      inputHash: null,
      error,
      results: [],
    }),
  });

  let loaded: LoadedInputs | null;
  try {
    loaded = await deps.load(companyId);
  } catch (error) {
    return fail(reason('Reading the books', error), null, '');
  }
  if (!loaded) return { status: 'skipped', reason: 'no data has been loaded yet' };

  const asOf = loaded.inputs.company.data_as_of;
  let results: ResultRow[];
  let inputHash: string;
  try {
    results = coreResultRows(computeCore(loaded.inputs, { asOf }));
    inputHash = inputFingerprint(loaded.inputs);
  } catch (error) {
    return fail(reason('Working out the numbers', error), asOf, loaded.dataVersion);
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
