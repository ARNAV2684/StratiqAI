/**
 * S12.3.3 · Finding the memories that fit a question, before Nova answers (docs/ai/memory-model.md, ADR-0095,
 * ADR-0025).
 *
 * 1. Read the company's kept memories as the signed-in person (the table's policy decides what comes back), the
 *    newest `RECALL_READ_MAX` only, so a big notebook can't slow every answer.
 * 2. Keep only current ones: kept (`confirmed` or `edited`), with words, not replaced, not ended. Suggestions and
 *    forgotten memories never come back.
 * 3. The newer statement wins (S12.7.2): of two current memories of the same kind and topic, only the newer.
 * 4. The founder's preferences are always given (ADR-0095), at most `PREFERENCES_MAX`.
 * 5. The rest are filtered by the kinds a question names ("our plans" looks at plans only) and ranked by what it
 *    names (the memory's topic, a year) and by
 *    closeness: meaning fingerprints (the free stand-in now; gte-small once its function is switched on,
 *    Arnav 4 Dec 2026: "Own small step after C") mixed with shared words, as ADR-0025 asked after the test's
 *    misses. The top `RECALL_TOP` above `RECALL_FLOOR` are taken, each with its freshness (S12.3.5).
 *
 * Nova's own code may not import `@stratiq/db/memories` (the import wall `ai-reads-saved-runs`), so the chat route
 * builds the reads (`memoryRecallDeps`) and hands them in; `recall.contract.test.ts` holds the shapes together.
 */
import {
  STAND_IN_FINGERPRINT_MODEL,
  similarity,
  standInFingerprinter,
  standInWords,
  type Fingerprinter,
} from './fingerprint';
import { freshnessOf, type MemoryFreshness } from './freshness';

export type { MemoryFreshness } from './freshness';

/** What recall reads of a stored memory: a structural slice of `@stratiq/db/memories`' `Memory`. */
export interface RecallMemory {
  id: string;
  kind: string;
  status: string;
  body: string | null;
  topic: string | null;
  stated: { dates?: { label: string; on: string }[] } | null;
  source: { kind: string };
  validTo: string | null;
  replacedById: string | null;
  createdAt: string;
  confirmedAt: string | null;
  editedAt: string | null;
}

/** By the person's own client, this company only, newest first, at most `RECALL_READ_MAX`. */
export interface RecallReads {
  list(input: { companyId: string }): Promise<RecallMemory[]>;
}

/**
 * The gte-small step · Fingerprints kept in the database (gte-small's only; the stand-in never stores one).
 * `match` runs as the signed-in person (`match_memories`, the table's policy decides); `save` is the server's.
 */
export interface StoredFingerprints {
  /**
   * The ids of this company's kept memories with no fingerprint stored, newest first, at most `limit`. Asked of
   * the database: a memory itself never says (its read leaves the long column out).
   */
  missing(input: { companyId: string; limit: number }): Promise<string[]>;
  /** This company's kept, current memories closest in meaning to a fingerprint, closest first. */
  match(input: {
    companyId: string;
    fingerprint: readonly number[];
    limit: number;
  }): Promise<{ id: string; similarity: number }[]>;
  /** Keep a memory's fresh fingerprint. */
  save(input: { companyId: string; memoryId: string; fingerprint: readonly number[] }): Promise<void>;
}

export interface RecallDeps {
  companyId: string;
  reads: RecallReads;
  /** How closeness in meaning is measured. Defaults to the free stand-in (no model, no network, no cost). */
  fingerprinter?: Fingerprinter;
  /**
   * The gte-small step: stored fingerprints. Used only with a real `fingerprinter` (never the stand-in): the
   * question is fingerprinted with the memories that have none yet, and those come back in `Recall.fresh`.
   */
  stored?: StoredFingerprints;
}

/** A fingerprint made for a memory during recall, to be stored after the answer. */
export interface FreshFingerprint {
  memoryId: string;
  fingerprint: number[];
}

/** One memory found for a question, with how fresh it is. */
export interface Recalled {
  memory: RecallMemory;
  freshness: MemoryFreshness;
  score: number;
}

export interface Recall {
  /** The memories that fit the question, best first. */
  memories: Recalled[];
  /** How the founder likes answers: given every time. */
  preferences: Recalled[];
  /** The gte-small step only: fingerprints made this time, for memories that had none stored. */
  fresh?: FreshFingerprint[];
}

/** What an answer keeps of the memories it was given: ids and freshness, never words. */
export interface RecalledRef {
  memoryId: string;
  freshness: MemoryFreshness;
}

/** The newest kept memories recall reads (the store's own list cap; named in docs/ai/memory-model.md). */
export const RECALL_READ_MAX = 500;
/** At most this many memories fit one question. */
export const RECALL_TOP = 5;
/** At most this many preferences go with every answer. */
export const PREFERENCES_MAX = 3;
/** A memory scoring below this doesn't fit the question. */
export const RECALL_FLOOR = 0.2;
/** With stored fingerprints: at most this many memories without one are fingerprinted per question (one call of 32 with the question). */
export const FRESH_MAX = 31;
/** With stored fingerprints: the closest this many stored ones get a meaning score; the rest rank on words. */
export const STORED_MATCH_LIMIT = 50;

export const NO_RECALL: Recall = { memories: [], preferences: [] };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Kept, with words, not replaced, and not ended on or before today ("no longer true" ends it from today). */
export function isRecallable(m: RecallMemory, today: string): boolean {
  return (
    (m.status === 'confirmed' || m.status === 'edited') &&
    typeof m.body === 'string' &&
    m.body.trim().length > 0 &&
    m.replacedById === null &&
    (m.validTo === null || m.validTo > today)
  );
}

/** The newer statement wins: of memories with the same kind and topic, only the newest stays. */
export function newestPerTopic<T extends RecallMemory>(memories: readonly T[]): T[] {
  const newest = new Map<string, T>();
  const out: T[] = [];
  for (const m of memories) {
    const topic = m.topic?.trim().toLowerCase();
    if (!topic) {
      out.push(m);
      continue;
    }
    const key = `${m.kind}|${topic}`;
    const seen = newest.get(key);
    if (!seen || m.createdAt > seen.createdAt || (m.createdAt === seen.createdAt && m.id > seen.id))
      newest.set(key, m);
  }
  return [...out, ...newest.values()];
}

const STOP = new Set(
  (
    'a an the and or but of to in on at for by with as about from into than then that this these those it its ' +
    'is are was were be been being am do does did have has had can could should would will shall may might must ' +
    'i me my mine we us our ours you your yours they them their he she his her ' +
    'what whats which who whom whose when where why how much many any some all no not more most very just ' +
    'tell show give let get got know think need want please there here if so up out over'
  ).split(' '),
);

/** A word cut to its stem, so "hire", "hires", "hired" and "hiring" meet. */
function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

/** The question's content words, stemmed (small words like "the" and "can" left out). */
export function recallWords(text: string): string[] {
  return [
    ...new Set(
      standInWords(text)
        .filter((w) => !STOP.has(w))
        .map(stem),
    ),
  ];
}

/** How many of the question's content words a memory shares, as a share of the question's (0 to 1). */
export function sharedWords(question: string, memory: string): number {
  const want = recallWords(question);
  if (want.length === 0) return 0;
  const have = new Set(recallWords(memory));
  return want.filter((w) => have.has(w)).length / want.length;
}

/** Kinds a question asks about by name ("what are our plans?", "why did we decide…"). */
const KIND_ASKED: [string, RegExp][] = [
  ['plan', /\b(?:my|our|the) (?:plans?|goals?|targets?)\b|\bwhat (?:are|were) (?:we|i) planning\b/i],
  ['decision', /\bdecisions?\b|\b(?:did|have|had) (?:we|i) decided?\b|\bwhy did (?:we|i)\b/i],
  ['assumption', /\bassum\w*|\bwhat do (?:we|i) expect\b/i],
  ['context', /\b(?:background|about (?:us|our business|our company|the company))\b/i],
  [
    'summary',
    /\b(?:summar\w*|last (?:chat|time we (?:talked|spoke))|we (?:talked|spoke) about|we discussed)\b/i,
  ],
];

export function kindsAsked(question: string): Set<string> {
  return new Set(KIND_ASKED.filter(([, re]) => re.test(question)).map(([k]) => k));
}

/** The years a question names ("in 2027", "Q1 2027"), to favour memories about the same time. */
const yearsIn = (text: string) => new Set([...text.matchAll(/\b(20\d{2})\b/g)].map((m) => m[1]!));

/** The topic's words all appear in the question ("seed round" in "when does the seed round close?"). */
function topicAsked(question: string, topic: string | null): boolean {
  if (!topic) return false;
  const words = recallWords(topic);
  if (words.length === 0) return false;
  const asked = new Set(recallWords(question));
  return words.every((w) => asked.has(w));
}

/** Chat summaries are history: an older one ranks lower (ADR-0095), halving every half year. */
function summaryWeight(m: RecallMemory, now: Date): number {
  if (m.kind !== 'summary') return 1;
  const days = Math.max(0, (now.getTime() - new Date(m.createdAt).getTime()) / 86_400_000);
  return Number.isFinite(days) ? 1 / (1 + days / 180) : 1;
}

const textOf = (m: RecallMemory) => (m.topic ? `${m.body} ${m.topic}` : (m.body ?? ''));
const newestFirst = (a: RecallMemory, b: RecallMemory) =>
  a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt > b.createdAt ? -1 : 1;

/** The memories that fit a question, and the founder's preferences, for one company on `now`'s day. */
export async function recallMemories(question: string, deps: RecallDeps, now: Date): Promise<Recall> {
  const today = iso(now);
  const read = await deps.reads.list({ companyId: deps.companyId });
  const current = newestPerTopic(read.slice(0, RECALL_READ_MAX).filter((m) => isRecallable(m, today)));

  const preferences = current
    .filter((m) => m.kind === 'preference')
    .sort(newestFirst)
    .slice(0, PREFERENCES_MAX)
    .map((memory): Recalled => ({ memory, freshness: 'current', score: 1 }));

  // A question that names a kind ("our plans", "why did we decide") looks only at that kind: a filter, not a hint.
  const kinds = kindsAsked(question);
  const others = current.filter((m) => m.kind !== 'preference' && (kinds.size === 0 || kinds.has(m.kind)));
  if (others.length === 0) return { memories: [], preferences };

  const closeness = await closenessOf(question, others, deps);
  const years = yearsIn(question);

  const scored: Recalled[] = [];
  others.forEach((memory, i) => {
    const meaning = closeness.of(memory, i);
    const words = sharedWords(question, textOf(memory));
    let score = Math.max(meaning, words);
    if (kinds.has(memory.kind)) score += 0.3;
    if (topicAsked(question, memory.topic)) score += 0.2;
    if (years.size > 0 && (memory.stated?.dates ?? []).some((d) => years.has(d.on.slice(0, 4))))
      score += 0.15;
    score *= summaryWeight(memory, now);
    if (score >= RECALL_FLOOR) scored.push({ memory, freshness: freshnessOf(memory, now), score });
  });
  scored.sort((a, b) => b.score - a.score || newestFirst(a.memory, b.memory));
  return {
    memories: scored.slice(0, RECALL_TOP),
    preferences,
    ...(closeness.fresh ? { fresh: closeness.fresh } : {}),
  };
}

interface Closeness {
  /** A memory's closeness in meaning to the question (0 to 1), by its place in `others`. */
  of(memory: RecallMemory, index: number): number;
  fresh?: FreshFingerprint[];
}

/** Every memory fingerprinted on the fly with one helper: the stand-in, or a helper with nothing stored. */
async function onTheFly(
  question: string,
  others: readonly RecallMemory[],
  fingerprinter: Fingerprinter,
): Promise<Closeness> {
  const [asked, ...prints] = await fingerprinter.fingerprint([question, ...others.map(textOf)]);
  return { of: (_m, i) => (asked && prints[i] ? Math.max(0, similarity(asked, prints[i]!)) : 0) };
}

/**
 * Closeness in meaning. Without stored fingerprints (or with the stand-in) it is exactly as before chunk F, with
 * no extra read. With them: the database says which memories have none (`missing`), one call fingerprints the
 * question and up to `FRESH_MAX` of those, and the stored ones are scored by the database (`match`). Anything
 * failing there and the whole question falls back to the stand-in, so two helpers' fingerprints are never
 * compared, and nothing is kept.
 */
async function closenessOf(
  question: string,
  others: readonly RecallMemory[],
  deps: RecallDeps,
): Promise<Closeness> {
  const helper = deps.fingerprinter;
  if (!deps.stored || !helper || helper.model === STAND_IN_FINGERPRINT_MODEL)
    return onTheFly(question, others, helper ?? standInFingerprinter());
  try {
    const none = new Set(await deps.stored.missing({ companyId: deps.companyId, limit: RECALL_READ_MAX }));
    const missing = others.filter((m) => none.has(m.id)).slice(0, FRESH_MAX);
    const [asked, ...prints] = await helper.fingerprint([question, ...missing.map(textOf)]);
    if (!asked || prints.length !== missing.length) throw new Error('fingerprints missing');
    const matches = await deps.stored.match({
      companyId: deps.companyId,
      fingerprint: asked,
      limit: STORED_MATCH_LIMIT,
    });
    const byId = new Map<string, number>();
    for (const m of matches) byId.set(m.id, m.similarity);
    const fresh = missing.map((m, i) => {
      byId.set(m.id, similarity(asked, prints[i]!));
      return { memoryId: m.id, fingerprint: prints[i]! };
    });
    return { of: (m) => Math.max(0, byId.get(m.id) ?? 0), fresh };
  } catch {
    const fallback = await onTheFly(question, others, standInFingerprinter());
    return { ...fallback, fresh: [] };
  }
}

/**
 * The gte-small step · After the answer: keep the fingerprints recall made, for this company's memories only.
 * Each save stands alone and a failed one is reported, never thrown. Returns how many were kept.
 */
export async function saveFreshFingerprints(
  recall: Recall,
  deps: Pick<RecallDeps, 'companyId' | 'stored'>,
  onError?: (error: unknown) => void,
): Promise<number> {
  if (!deps.stored || !recall.fresh || recall.fresh.length === 0) return 0;
  const stored = deps.stored;
  const results = await Promise.allSettled(
    recall.fresh.map((f) =>
      stored.save({ companyId: deps.companyId, memoryId: f.memoryId, fingerprint: f.fingerprint }),
    ),
  );
  let kept = 0;
  for (const r of results) {
    if (r.status === 'fulfilled') kept += 1;
    else onError?.(r.reason);
  }
  return kept;
}

/** Ids and freshness only, for the answer (chunk D's chips read them). */
export function recalledRefs(recall: Recall): RecalledRef[] {
  return [...recall.memories, ...recall.preferences].map((r) => ({
    memoryId: r.memory.id,
    freshness: r.freshness,
  }));
}
