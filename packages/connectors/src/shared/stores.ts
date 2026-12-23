import type { Source } from './types';

/**
 * Storage interfaces (ADR-0070). The connectors only ever talk to these. The lane that owns the
 * database implements each one over Postgres as a thin adapter; `memory-stores.ts` holds the in-memory
 * versions the tests use, and those define the behaviour an adapter must match.
 */

// --- raw records (plan S5.2.2: `raw_records`) -----------------------------------------------------

export interface RawRecordKey {
  companyId: string;
  source: Source;
  /** `customer`, `invoice`, `event` … for Stripe; `Account`, `report:GeneralLedger` … for QuickBooks. */
  objectType: string;
  /** The ID the source gave the object. Reports, which have none, use a built key such as `2025-03`. */
  sourceId: string;
}

export interface RawRecordInput extends RawRecordKey {
  /** The object exactly as received. Never cleaned, trimmed or re-shaped. */
  payload: unknown;
  syncRunId: string;
  /** When we received it (ISO). */
  receivedAt: string;
  /**
   * How fresh this copy is, in seconds since 1970: the fetch time for a listed object, the event's
   * `created` for a webhook. Used to refuse an older copy that arrives late (ordering safety).
   */
  sourceTimestamp: number;
  /** True when the source says the object was deleted. The record is kept; nothing is erased. */
  deleted?: boolean;
  /**
   * What counts as "the content" when deciding whether this copy differs from the newest stored one.
   * Default: the payload itself. A QuickBooks report passes itself without the time it was generated,
   * so pulling an unchanged month again is not mistaken for a change. The full payload is still stored.
   */
  hashOf?: unknown;
}

export interface RawRecord extends RawRecordKey {
  id: string;
  payload: unknown;
  /** SHA-256 of the payload's stable JSON form. */
  hash: string;
  /** 1 for the first copy; +1 each time the content changes. */
  version: number;
  syncRunId: string;
  receivedAt: string;
  sourceTimestamp: number;
  deleted: boolean;
}

export interface RawPutResult {
  record: RawRecord;
  /** False when the same content was already the latest version: nothing was written. */
  inserted: boolean;
}

/**
 * Append-only store of exact copies.
 *
 * Contract:
 * - `put` never updates or deletes a row. It appends a new version, or does nothing.
 * - It does nothing when the newest version of the same key has the same `hash` and `deleted` flag.
 *   So the same object arriving twice (a retried page, a webhook plus the nightly catch-up) is stored
 *   once.
 * - Unique key: (`companyId`, `source`, `objectType`, `sourceId`, `version`). Two writers racing on
 *   the same key cannot both insert the same version.
 * - `putMany` ends exactly as one `put` after another would, in far fewer requests.
 */
export interface RawStore {
  put(input: RawRecordInput): Promise<RawPutResult>;
  /** Stores a group, in order. Per record: true when a new version was written. */
  putMany(inputs: readonly RawRecordInput[]): Promise<boolean[]>;
  /** The newest version for a key, or null. */
  latest(key: RawRecordKey): Promise<RawRecord | null>;
  /** The newest version of every object of a type. `sourceIdPrefix` narrows it (invoice lines of one invoice). */
  listLatest(query: {
    companyId: string;
    source: Source;
    objectType: string;
    sourceIdPrefix?: string;
  }): Promise<RawRecord[]>;
  /** Every version for a key, oldest first. */
  history(key: RawRecordKey): Promise<RawRecord[]>;
}

// --- cursors (resumable jobs) ---------------------------------------------------------------------

export interface CursorKey {
  companyId: string;
  source: Source;
  /** `first-load`, `catch-up`, `full-recheck` … */
  job: string;
  /** One step of the job: an object type, a report, a month. */
  step: string;
}

export interface CursorState {
  /** Where to continue from. Its meaning belongs to the step (an object ID, a row position, a month). */
  cursor: string | null;
  /** True when the step has nothing left to do. */
  done: boolean;
  /** How many objects the step has stored so far. */
  count: number;
  /** Small values a step must keep stable across a resume (for example the start of its date window). */
  meta?: Record<string, string>;
  updatedAt: string;
}

/**
 * One saved position per step of a job. A job that is killed starts again, reads its cursors and
 * continues where it stopped. Plan S5.2.1 does not name a table for this; `sync_cursors` is suggested.
 */
export interface CursorStore {
  get(key: CursorKey): Promise<CursorState | null>;
  set(key: CursorKey, state: CursorState): Promise<void>;
  /** Forget every step of a job, so the next run starts from the beginning. */
  clearJob(key: Omit<CursorKey, 'step'>): Promise<void>;
}

// --- processed events (idempotent webhooks) -------------------------------------------------------

/** Remembers which source events were already handled, so each is processed once. */
export interface EventLedger {
  has(source: Source, eventId: string): Promise<boolean>;
  /** Returns false when the event was already recorded. */
  record(source: Source, eventId: string, atIso: string): Promise<boolean>;
}

// --- progress -------------------------------------------------------------------------------------

/** Sent while a load runs, for the "reading your books" screen and the admin console (S6.2.3, S7.2.6). */
export interface ProgressEvent {
  companyId: string;
  source: Source;
  job: string;
  /** The object type or report being read. */
  step: string;
  /** Position of this step in the job, starting at 1. */
  stepIndex: number;
  stepCount: number;
  status: 'started' | 'progress' | 'done' | 'skipped';
  /** Objects stored for this step so far. */
  count: number;
  at: string;
}

export type ProgressListener = (event: ProgressEvent) => void | Promise<void>;
