import { contentHash } from './hash';
import type {
  CursorKey,
  CursorState,
  CursorStore,
  EventLedger,
  RawPutResult,
  RawRecord,
  RawRecordInput,
  RawRecordKey,
  RawStore,
} from './stores';
import type { Source } from './types';

/** In-memory stores for tests and local scripts. They define the behaviour a Postgres adapter must match. */

const rawKey = (k: RawRecordKey): string => [k.companyId, k.source, k.objectType, k.sourceId].join('\u0000');

export class InMemoryRawStore implements RawStore {
  private readonly versions = new Map<string, RawRecord[]>();
  private nextId = 1;

  async put(input: RawRecordInput): Promise<RawPutResult> {
    const key = rawKey(input);
    const list = this.versions.get(key) ?? [];
    const newest = list.at(-1);
    const hash = contentHash(input.hashOf === undefined ? input.payload : input.hashOf);
    const deleted = input.deleted ?? false;
    if (newest && newest.hash === hash && newest.deleted === deleted)
      return { record: newest, inserted: false };
    const record: RawRecord = {
      id: `raw_${this.nextId++}`,
      companyId: input.companyId,
      source: input.source,
      objectType: input.objectType,
      sourceId: input.sourceId,
      // A copy, so later changes to the caller's object cannot alter what was stored.
      payload: structuredClone(input.payload),
      hash,
      version: (newest?.version ?? 0) + 1,
      syncRunId: input.syncRunId,
      receivedAt: input.receivedAt,
      sourceTimestamp: input.sourceTimestamp,
      deleted,
    };
    list.push(record);
    this.versions.set(key, list);
    return { record, inserted: true };
  }

  async putMany(inputs: readonly RawRecordInput[]): Promise<boolean[]> {
    const written: boolean[] = [];
    for (const input of inputs) written.push((await this.put(input)).inserted);
    return written;
  }

  async latest(key: RawRecordKey): Promise<RawRecord | null> {
    return this.versions.get(rawKey(key))?.at(-1) ?? null;
  }

  async listLatest(query: {
    companyId: string;
    source: Source;
    objectType: string;
    sourceIdPrefix?: string;
  }): Promise<RawRecord[]> {
    const out: RawRecord[] = [];
    for (const list of this.versions.values()) {
      const newest = list.at(-1);
      if (!newest) continue;
      if (
        newest.companyId === query.companyId &&
        newest.source === query.source &&
        newest.objectType === query.objectType &&
        (query.sourceIdPrefix === undefined || newest.sourceId.startsWith(query.sourceIdPrefix))
      )
        out.push(newest);
    }
    return out;
  }

  async history(key: RawRecordKey): Promise<RawRecord[]> {
    return [...(this.versions.get(rawKey(key)) ?? [])];
  }

  /** Test helper: every stored version. */
  all(): RawRecord[] {
    return [...this.versions.values()].flat();
  }
}

const cursorKey = (k: CursorKey): string => [k.companyId, k.source, k.job, k.step].join('\u0000');

export class InMemoryCursorStore implements CursorStore {
  private readonly states = new Map<string, CursorState>();
  async get(key: CursorKey): Promise<CursorState | null> {
    const state = this.states.get(cursorKey(key));
    return state ? { ...state, meta: state.meta ? { ...state.meta } : undefined } : null;
  }
  async set(key: CursorKey, state: CursorState): Promise<void> {
    this.states.set(cursorKey(key), { ...state, meta: state.meta ? { ...state.meta } : undefined });
  }
  async clearJob(key: Omit<CursorKey, 'step'>): Promise<void> {
    const prefix = [key.companyId, key.source, key.job, ''].join('\u0000');
    for (const k of [...this.states.keys()]) if (k.startsWith(prefix)) this.states.delete(k);
  }
}

export class InMemoryEventLedger implements EventLedger {
  private readonly seen = new Map<string, string>();
  async has(source: Source, eventId: string): Promise<boolean> {
    return this.seen.has(`${source}:${eventId}`);
  }
  async record(source: Source, eventId: string, atIso: string): Promise<boolean> {
    const key = `${source}:${eventId}`;
    if (this.seen.has(key)) return false;
    this.seen.set(key, atIso);
    return true;
  }
}
