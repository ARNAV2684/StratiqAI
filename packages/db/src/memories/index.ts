/**
 * S12.1.2, S12.1.3, S12.3.2 · What Nova remembers (migration `memories`, docs/ai/memory-model.md,
 * ADR-0095 for the six kinds, ADR-0025 for the fingerprints).
 *
 * Arnav's choices (3 Dec 2026): memories are seen by "Everyone who sees the numbers" and changed by
 * "Everyone except viewers"; a suggestion is seen by "Only the person who chatted"; staff "Only with
 * break-glass".
 *
 * Writes take the server's own client. A person's act (remember, keep, edit, forget, turn down) names
 * them in its `x-sq-actor` header and the database checks their role (pgTAP 0022); Nova's suggestions and
 * the system's memories name no one. Reads take the signed-in person's client, so the table's policy decides
 * what comes back; every query also names the company, and a row of another company is dropped even if one
 * came back. Failures name the operation and the database's code, never a value or a memory's words.
 */
import type { Database, Json } from '../database.types';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import { MEMORY_PAUSED } from './pause';

type Tables = Database['public']['Tables'];
export type MemoryRow = Tables['memories']['Row'];

/** ADR-0095's six kinds, as the database's check lists them. */
export const MEMORY_KINDS = ['decision', 'assumption', 'plan', 'context', 'preference', 'summary'] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

export const MEMORY_STATUSES = ['proposed', 'confirmed', 'edited', 'forgotten'] as const;
export type MemoryStatus = (typeof MEMORY_STATUSES)[number];

export const MEMORY_SOURCES = ['chat', 'decision', 'memory_page', 'chat_summary'] as const;
export type MemorySourceKind = (typeof MEMORY_SOURCES)[number];

/** gte-small's fingerprint length (ADR-0025): the column is `vector(384)`. */
export const FINGERPRINT_LENGTH = 384;
/** The database's limits on a memory's words, its topic and its quote. */
export const BODY_MAX = 1000;
export const TOPIC_MAX = 80;
export const QUOTE_MAX = 1000;
/** Recall asks for at most this many memories at once; the database allows 50. */
export const MATCH_LIMIT_MAX = 50;
/** A list reads at most this many memories, newest first (recall's bounded read, S12.3.3). */
export const LIST_MAX = 500;

/** A date the founder stated ("raise by 31 March 2027"). */
export interface StatedDate {
  label: string;
  /** yyyy-mm-dd */
  on: string;
}
/** An amount the founder stated ("an engineer costs about $12k a month"), in cents. USD only. */
export interface StatedAmount {
  label: string;
  cents: number;
  currency: 'USD';
}
/** The dates and amounts the founder stated. Nova repeats one only labelled "you told me" (S12.3.4). */
export interface Stated {
  dates?: StatedDate[];
  amounts?: StatedAmount[];
}

const LABEL_MAX = 80;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(on: string): boolean {
  if (!DATE_RE.test(on)) return false;
  const d = new Date(`${on}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === on;
}

function isLabel(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= LABEL_MAX;
}

/**
 * The stated figures in the shape the store keeps, or null when there are none or any part is wrong. A
 * figure that isn't clean is dropped whole rather than half-kept: a wrong number Nova repeats as "you told
 * me" is worse than none.
 */
export function parseStated(raw: unknown): Stated | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (Object.keys(obj).some((k) => k !== 'dates' && k !== 'amounts')) return null;
  const out: Stated = {};
  if (obj.dates !== undefined) {
    if (!Array.isArray(obj.dates)) return null;
    const dates: StatedDate[] = [];
    for (const d of obj.dates) {
      const r = d as Record<string, unknown> | null;
      if (!r || !isLabel(r.label) || typeof r.on !== 'string' || !isRealDate(r.on)) return null;
      dates.push({ label: r.label.trim(), on: r.on });
    }
    if (dates.length) out.dates = dates;
  }
  if (obj.amounts !== undefined) {
    if (!Array.isArray(obj.amounts)) return null;
    const amounts: StatedAmount[] = [];
    for (const a of obj.amounts) {
      const r = a as Record<string, unknown> | null;
      if (
        !r ||
        !isLabel(r.label) ||
        typeof r.cents !== 'number' ||
        !Number.isSafeInteger(r.cents) ||
        r.currency !== 'USD'
      )
        return null;
      amounts.push({ label: r.label.trim(), cents: r.cents, currency: 'USD' });
    }
    if (amounts.length) out.amounts = amounts;
  }
  return out.dates || out.amounts ? out : null;
}

/**
 * A fingerprint as the database takes it (`[0.1,0.2,…]`). Refuses one of the wrong length or with a value
 * that isn't a finite number, so a broken helper can never store a fingerprint recall would trust.
 */
export function toVectorLiteral(fingerprint: readonly number[]): string {
  if (fingerprint.length !== FINGERPRINT_LENGTH || !fingerprint.every((x) => Number.isFinite(x)))
    throw new DbError('toVectorLiteral', 'invalid_fingerprint', 'a fingerprint has 384 finite numbers');
  return `[${fingerprint.join(',')}]`;
}

/** One memory as the page, recall and the capture job see it. A forgotten one has no words. */
export interface Memory {
  id: string;
  kind: MemoryKind;
  status: MemoryStatus;
  body: string | null;
  topic: string | null;
  stated: Stated | null;
  source: {
    kind: MemorySourceKind;
    conversationId: string | null;
    messageId: string | null;
    /** The exact sentence it came from: what the page and the chips show. */
    quote: string | null;
    eventId: string | null;
  };
  author: { kind: 'member' | 'nova' | 'system'; userId: string | null };
  /** A suggestion's person: the only one who sees it before it's kept. */
  chatUserId: string | null;
  confidence: number | null;
  validFrom: string | null;
  validTo: string | null;
  replacedById: string | null;
  createdAt: string;
  confirmedAt: string | null;
  editedAt: string | null;
  forgottenAt: string | null;
}

const isKind = (k: string): k is MemoryKind => (MEMORY_KINDS as readonly string[]).includes(k);
const isStatus = (s: string): s is MemoryStatus => (MEMORY_STATUSES as readonly string[]).includes(s);
const isSource = (s: string): s is MemorySourceKind => (MEMORY_SOURCES as readonly string[]).includes(s);
const isAuthor = (a: string): a is Memory['author']['kind'] =>
  a === 'member' || a === 'nova' || a === 'system';

/** A row as a memory, or null when the row holds a kind, status or source this code doesn't know. */
export function toMemory(r: MemoryRow): Memory | null {
  if (!isKind(r.kind) || !isStatus(r.status) || !isSource(r.source_kind) || !isAuthor(r.author_kind))
    return null;
  return {
    id: r.id,
    kind: r.kind,
    status: r.status,
    body: r.body,
    topic: r.topic,
    stated: parseStated(r.stated),
    source: {
      kind: r.source_kind,
      conversationId: r.source_conversation_id,
      messageId: r.source_message_id,
      quote: r.source_quote,
      eventId: r.source_event_id,
    },
    author: { kind: r.author_kind, userId: r.author_user_id },
    chatUserId: r.chat_user_id,
    confidence: r.confidence === null ? null : Number(r.confidence),
    validFrom: r.valid_from,
    validTo: r.valid_to,
    replacedById: r.replaced_by_id,
    createdAt: r.created_at,
    confirmedAt: r.confirmed_at,
    editedAt: r.edited_at,
    forgottenAt: r.forgotten_at,
  };
}

// Every column but the fingerprint: it is long, and only recall's own search reads it. `toMemory` reads only
// these, so a memory never says whether it has a fingerprint: `storedFingerprints().missing` asks the database.
export const MEMORY_COLUMNS =
  'id, company_id, kind, status, body, topic, stated, source_kind, source_conversation_id, source_message_id, ' +
  'source_quote, source_event_id, author_kind, author_user_id, chat_user_id, confidence, valid_from, valid_to, ' +
  'replaced_by_id, created_at, confirmed_at, confirmed_by, edited_at, edited_by, forgotten_at, forgotten_by';

const fail = (operation: string, error: { code?: string; hint?: string } | null | undefined): never => {
  // S12.4.2: while memory is paused the database refuses new memories with this hint (`isMemoryPaused`).
  if (error?.hint === MEMORY_PAUSED) throw new DbError(operation, MEMORY_PAUSED, 'memory is paused');
  throw new DbError(operation, error?.code, 'the database refused it');
};

const words = (operation: string, text: string, max: number): string => {
  const t = text.trim();
  if (t.length < 1 || t.length > max)
    throw new DbError(operation, 'invalid_text', `the words must be 1 to ${max} characters`);
  return t;
};
const maybeWords = (operation: string, text: string | null | undefined, max: number) =>
  text === null || text === undefined ? null : words(operation, text, max);
const statedJson = (operation: string, stated: Stated | null | undefined): Json | null => {
  if (stated === null || stated === undefined) return null;
  const clean = parseStated(stated);
  if (!clean) throw new DbError(operation, 'invalid_stated', 'a stated date or amount is not clean');
  return clean as unknown as Json;
};
const dateOrNull = (operation: string, on: string | null | undefined): string | null => {
  if (on === null || on === undefined) return null;
  if (!isRealDate(on)) throw new DbError(operation, 'invalid_date', 'a date is yyyy-mm-dd');
  return on;
};

/** What the founder or Nova says the memory holds. */
export interface MemoryContent {
  kind: MemoryKind;
  body: string;
  topic?: string | null;
  stated?: Stated | null;
  validFrom?: string | null;
  validTo?: string | null;
}

const content = (operation: string, c: MemoryContent) => {
  if (!isKind(c.kind)) throw new DbError(operation, 'invalid_kind', 'not one of the six kinds');
  return {
    kind: c.kind,
    body: words(operation, c.body, BODY_MAX),
    topic: maybeWords(operation, c.topic, TOPIC_MAX),
    stated: statedJson(operation, c.stated),
    valid_from: dateOrNull(operation, c.validFrom),
    valid_to: dateOrNull(operation, c.validTo),
  };
};

/** Writes, by the server's own client: acting for the person (`x-sq-actor`) for their acts. */
export function memoryWrites(db: Db) {
  const insertOne = async (operation: string, row: Tables['memories']['Insert']): Promise<string> => {
    const { data, error } = await db.from('memories').insert(row).select('id').single();
    if (error || !data) return fail(operation, error);
    return data.id;
  };

  /** One update of one memory of the company; false when nothing matched (already gone, or not theirs). */
  const updateOne = async (
    operation: string,
    companyId: string,
    memoryId: string,
    patch: Tables['memories']['Update'],
    only?: { status: MemoryStatus[] },
  ): Promise<boolean> => {
    let query = db.from('memories').update(patch).eq('company_id', companyId).eq('id', memoryId);
    if (only) query = query.in('status', only.status);
    const { data, error } = await query.select('id');
    if (error) return fail(operation, error);
    return (data ?? []).length > 0;
  };

  return {
    /**
     * A member's own "remember that…", or a memory typed on the Memory page: kept at once. From a chat it
     * keeps the sentence it came from.
     */
    async remember(input: {
      companyId: string;
      userId: string;
      memory: MemoryContent;
      from:
        | { kind: 'memory_page' }
        | { kind: 'chat'; conversationId: string; messageId?: string | null; quote: string };
    }) {
      const op = 'rememberMemory';
      return insertOne(op, {
        company_id: input.companyId,
        status: 'confirmed',
        author_kind: 'member',
        author_user_id: input.userId,
        ...content(op, input.memory),
        ...(input.from.kind === 'chat'
          ? {
              source_kind: 'chat',
              source_conversation_id: input.from.conversationId,
              source_message_id: input.from.messageId ?? null,
              source_quote: words(op, input.from.quote, QUOTE_MAX),
            }
          : { source_kind: 'memory_page' }),
      });
    },

    /** Nova's suggestion from a person's chat (the capture job, S12.2.1): waits for that person. */
    async propose(input: {
      companyId: string;
      chatUserId: string;
      conversationId: string;
      messageId?: string | null;
      quote: string;
      confidence: number;
      memory: MemoryContent;
    }) {
      const op = 'proposeMemory';
      if (!(input.confidence >= 0 && input.confidence <= 1))
        throw new DbError(op, 'invalid_confidence', 'how sure is between 0 and 1');
      return insertOne(op, {
        company_id: input.companyId,
        status: 'proposed',
        author_kind: 'nova',
        chat_user_id: input.chatUserId,
        confidence: Math.round(input.confidence * 100) / 100,
        source_kind: 'chat',
        source_conversation_id: input.conversationId,
        source_message_id: input.messageId ?? null,
        source_quote: words(op, input.quote, QUOTE_MAX),
        ...content(op, input.memory),
      });
    },

    /** A decision in the history becomes a memory on its own (S12.2.4). One per decision. */
    async fromDecision(input: {
      companyId: string;
      eventId: string;
      body: string;
      topic?: string | null;
      validFrom?: string | null;
    }) {
      const op = 'memoryFromDecision';
      return insertOne(op, {
        company_id: input.companyId,
        status: 'confirmed',
        author_kind: 'system',
        source_kind: 'decision',
        source_event_id: input.eventId,
        ...content(op, {
          kind: 'decision',
          body: input.body,
          topic: input.topic,
          validFrom: input.validFrom,
        }),
      });
    },

    /** A chat's summary, kept on its own at the end of the chat. Never amounts (ADR-0095). */
    async summarise(input: {
      companyId: string;
      conversationId: string;
      body: string;
      topic?: string | null;
      stated?: Stated | null;
    }) {
      const op = 'summariseChat';
      if (input.stated?.amounts?.length)
        throw new DbError(op, 'summary_amounts', 'a chat summary carries no amounts');
      return insertOne(op, {
        company_id: input.companyId,
        status: 'confirmed',
        author_kind: 'system',
        source_kind: 'chat_summary',
        source_conversation_id: input.conversationId,
        ...content(op, { kind: 'summary', body: input.body, topic: input.topic, stated: input.stated }),
      });
    },

    /** Its person keeps a suggestion, as it is. */
    async keep(input: { companyId: string; memoryId: string }) {
      return updateOne(
        'keepMemory',
        input.companyId,
        input.memoryId,
        { status: 'confirmed' },
        {
          status: ['proposed'],
        },
      );
    },

    /**
     * Change a memory's words, topic, figures or dates: keeping a suggestion with changes, or editing a kept
     * memory. Its fingerprint is emptied by the database and made again.
     */
    async edit(input: {
      companyId: string;
      memoryId: string;
      changes: { body?: string; topic?: string | null; stated?: Stated | null; validFrom?: string | null };
    }) {
      const op = 'editMemory';
      const patch: Tables['memories']['Update'] = { status: 'edited' };
      if (input.changes.body !== undefined) patch.body = words(op, input.changes.body, BODY_MAX);
      if (input.changes.topic !== undefined) patch.topic = maybeWords(op, input.changes.topic, TOPIC_MAX);
      if (input.changes.stated !== undefined) patch.stated = statedJson(op, input.changes.stated);
      if (input.changes.validFrom !== undefined) patch.valid_from = dateOrNull(op, input.changes.validFrom);
      return updateOne(op, input.companyId, input.memoryId, patch, {
        status: ['proposed', 'confirmed', 'edited'],
      });
    },

    /** Forget a memory: its words, figures, quote and fingerprint are deleted by the database, for good. */
    async forget(input: { companyId: string; memoryId: string }) {
      return updateOne(
        'forgetMemory',
        input.companyId,
        input.memoryId,
        { status: 'forgotten' },
        {
          status: ['proposed', 'confirmed', 'edited'],
        },
      );
    },

    /** Its person says no to a suggestion: it was never a memory, so it goes. */
    async turnDown(input: { companyId: string; memoryId: string }): Promise<boolean> {
      const { data, error } = await db
        .from('memories')
        .delete()
        .eq('company_id', input.companyId)
        .eq('id', input.memoryId)
        .eq('status', 'proposed')
        .select('id');
      if (error) return fail('turnDownMemory', error);
      return (data ?? []).length > 0;
    },

    /** A newer memory replaces this one ("the newer statement wins", S12.2.5): both stay, linked. */
    async replace(input: { companyId: string; memoryId: string; replacedById: string; validTo: string }) {
      const op = 'replaceMemory';
      return updateOne(
        op,
        input.companyId,
        input.memoryId,
        { replaced_by_id: input.replacedById, valid_to: dateOrNull(op, input.validTo) },
        { status: ['confirmed', 'edited'] },
      );
    },

    /**
     * S12.2.3 · "That's no longer true": a kept memory stops holding from `validTo` and stays in the history.
     * Acting for the person (the role lock applies); false when it isn't kept any more.
     */
    async end(input: { companyId: string; memoryId: string; validTo: string }) {
      const op = 'endMemory';
      return updateOne(
        op,
        input.companyId,
        input.memoryId,
        { valid_to: dateOrNull(op, input.validTo) },
        { status: ['confirmed', 'edited'] },
      );
    },

    /** The system fills in a memory's meaning fingerprint (gte-small, ADR-0025). */
    async setFingerprint(input: { companyId: string; memoryId: string; fingerprint: readonly number[] }) {
      return updateOne(
        'setMemoryFingerprint',
        input.companyId,
        input.memoryId,
        { fingerprint: toVectorLiteral(input.fingerprint) },
        { status: ['proposed', 'confirmed', 'edited'] },
      );
    },
  };
}

/** Reads, by the signed-in person's client: the table's policy decides what comes back. */
export function memoryReads(db: Db) {
  const ofCompany = (companyId: string, rows: unknown[] | null) =>
    ((rows ?? []) as MemoryRow[])
      .filter((r) => r.company_id === companyId)
      .map(toMemory)
      .filter((m): m is Memory => m !== null);

  return {
    /**
     * The company's memories, newest first: kept ones by default, or the person's open suggestions, or
     * the forgotten notes (no words) for the page's history.
     */
    async list(input: {
      companyId: string;
      show?: 'kept' | 'suggestions' | 'forgotten';
      kinds?: MemoryKind[];
    }): Promise<Memory[]> {
      const show = input.show ?? 'kept';
      const statuses: MemoryStatus[] =
        show === 'kept' ? ['confirmed', 'edited'] : show === 'suggestions' ? ['proposed'] : ['forgotten'];
      let query = db
        .from('memories')
        .select(MEMORY_COLUMNS)
        .eq('company_id', input.companyId)
        .in('status', statuses);
      if (input.kinds?.length) query = query.in('kind', input.kinds);
      const { data, error } = await query
        .order('created_at', { ascending: false })
        .order('id')
        .limit(LIST_MAX);
      if (error) return fail('listMemories', error);
      return ofCompany(input.companyId, data as unknown[] | null);
    },

    /** Some memories by id (recall's top few, a chip's memory). Only the company's come back. */
    async byIds(input: { companyId: string; ids: string[] }): Promise<Memory[]> {
      if (input.ids.length === 0) return [];
      const { data, error } = await db
        .from('memories')
        .select(MEMORY_COLUMNS)
        .eq('company_id', input.companyId)
        .in('id', input.ids);
      if (error) return fail('memoriesByIds', error);
      return ofCompany(input.companyId, data as unknown[] | null);
    },

    /**
     * The kept, current memories closest in meaning to a fingerprint, closest first (S12.3.2). Suggestions,
     * forgotten and replaced memories never come back. Recall itself (filters, the top few, their sources)
     * is chunk C's.
     */
    async closest(input: {
      companyId: string;
      fingerprint: readonly number[];
      kinds?: MemoryKind[];
      limit?: number;
    }): Promise<{ id: string; similarity: number }[]> {
      const limit = Math.min(Math.max(Math.trunc(input.limit ?? 8), 1), MATCH_LIMIT_MAX);
      const { data, error } = await db.rpc('match_memories', {
        p_company_id: input.companyId,
        p_fingerprint: toVectorLiteral(input.fingerprint),
        ...(input.kinds?.length ? { p_kinds: input.kinds } : {}),
        p_limit: limit,
      });
      if (error) return fail('closestMemories', error);
      return (data ?? [])
        .filter((r) => typeof r.id === 'string' && Number.isFinite(r.similarity))
        .map((r) => ({ id: r.id, similarity: r.similarity }));
    },
  };
}

/** S12.2.4 · A saved decision becomes a memory on its own. */
export { decisionTopic, rememberDecision, type RememberDecisionResult } from './decision';

/** S12.2.3 · What Nova's memory commands read and write with (the chat route hands it to `runMemoryCommand`). */
export { memoryCommandDeps } from './commands';

/** S12.3.3 · What Nova's recall reads with, for one signed-in person in one company (the chat route hands it in). */
export { memoryRecallDeps } from './recall';
/** S12 · The gte-small step: stored fingerprints for recall (matched as the person, saved by the server). */
export { storedFingerprints } from './fingerprints';

/** S12.4.2 · "Pause memory": the company's switch, and the refusal of new memories while it's paused. */
export { MEMORY_PAUSED, NEVER_PAUSED, isMemoryPaused, memoryPause, type MemoryPauseState } from './pause';

/** S12.8.2 · Each saved what-if's call against what happened since, from saved runs (chunk E). */
export {
  OUTCOMES_MAX,
  decisionOutcomes,
  outcomesFrom,
  type CashCheck,
  type DecisionOutcome,
  type DecisionOutcomes,
  type OutcomeSources,
} from './outcome';
