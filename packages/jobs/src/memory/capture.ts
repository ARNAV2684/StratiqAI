/**
 * S12.2.1 · Which sentences of a founder's question Nova suggests remembering (docs/ai/memory-model.md).
 *
 * The free stand-in (no model, nothing sent out): a sentence is suggested only when it reads as a statement
 * about the business: not a question or a request, with a first-person subject ("we", "our", "I") and a word
 * that says something lasting (a plan, a hire, a price, a preference). At most `CAPTURE_MAX` per question.
 * It finds the obvious ones and misses the rest; a model's reading (Haiku) is a paid call and waits for
 * Arnav's yes, behind the same `MemoryCapturer` interface.
 *
 * Suggestions are only suggestions: never used until their person keeps them (ADR-0095).
 */

export type CaptureKind = 'plan' | 'assumption' | 'preference' | 'context';

export interface Captured {
  /** The founder's exact sentence: the memory's words and its quote. */
  sentence: string;
  kind: CaptureKind;
  /** How sure the capture is, 0 to 1. */
  confidence: number;
}

export interface MemoryCapturer {
  readonly model: string;
  capture(question: string): Promise<Captured[]>;
}

export const STAND_IN_CAPTURE_MODEL = 'stand-in-capture-v1';
export const CAPTURE_MAX = 3;
const SENTENCE_MIN = 20;
const SENTENCE_MAX = 300;

const REQUEST =
  /^(?:what|how|why|when|where|who|which|whose|can|could|should|would|will you|is|are|was|were|do|does|did|show|tell|give|list|compare|explain|help|please|let'?s|let us|remember|forget|hi|hello|thanks|thank you)\b/i;
const FIRST_PERSON = /\b(?:we|we['’](?:re|ve|ll|d)|our|ours|us|i|i['’](?:m|ve|ll|d)|my)\b/i;
const LASTING =
  /\b(?:plan|plans|planning|planned|will|going to|intend|aim|target|expect|assume|hire|hiring|hired|raise|raising|raised|launch|launching|sell|selling|charge|charging|price|pricing|prefer|always|never|decided|budget|close|closing|sign|signed|renew|renews|churn|cut|cutting)\b/i;
const FIRMER = /\b(?:plan|plans|planning|planned|decided|will|going to|signed|hired|raised)\b/i;

/** The sentences of a text, as written (trimmed), split at full stops, exclamation and question marks, and lines. */
export function sentencesOf(text: string): string[] {
  return (text.match(/[^.!?\n]+[.!?]?/g) ?? []).map((s) => s.trim()).filter(Boolean);
}

/** The same kind guess as `@stratiq/ai`'s `memoryKindFor` (kept here so jobs needs no new dependency). */
export function captureKindFor(text: string): CaptureKind {
  const t = text.toLowerCase();
  if (/\b(prefer|always|never|don(?:'|’)?t (?:show|tell|use)|please (?:show|use))\b/.test(t))
    return 'preference';
  if (/\b(assum|expect|should|likely|probably|estimate|forecast)\w*/.test(t)) return 'assumption';
  if (/\b(plan|will|going to|intend|aim|next (?:month|quarter|year)|by (?:q[1-4]|the end))\b/.test(t))
    return 'plan';
  return 'context';
}

/** The stand-in: statement sentences of the question, as written. */
export function standInCapture(question: string): Captured[] {
  const out: Captured[] = [];
  for (const raw of sentencesOf(question)) {
    const sentence = raw.replace(/[.!]+$/, '').trim();
    if (raw.endsWith('?')) continue;
    if (sentence.length < SENTENCE_MIN || sentence.length > SENTENCE_MAX) continue;
    if (REQUEST.test(sentence)) continue;
    if (!FIRST_PERSON.test(sentence) || !LASTING.test(sentence)) continue;
    out.push({ sentence, kind: captureKindFor(sentence), confidence: FIRMER.test(sentence) ? 0.6 : 0.4 });
    if (out.length === CAPTURE_MAX) break;
  }
  return out;
}

export function standInCapturer(): MemoryCapturer {
  return { model: STAND_IN_CAPTURE_MODEL, capture: async (question) => standInCapture(question) };
}

const STOP = new Set([
  'the',
  'a',
  'an',
  'we',
  'our',
  'us',
  'i',
  'my',
  'me',
  'is',
  'are',
  'was',
  'were',
  'be',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'and',
  'or',
  'that',
  'this',
  'it',
  'its',
  'with',
  'by',
  'as',
  'about',
  'do',
  'does',
  'have',
  'has',
  'no',
  'longer',
  'true',
  'not',
]);

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9$%]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));

/** The share of a sentence's words (small words left out) another text shares: as `@stratiq/ai`'s `wordOverlap`. */
export function captureOverlap(sentence: string, other: string): number {
  const want = new Set(wordsOf(sentence).filter((w) => !STOP.has(w)));
  if (want.size === 0) return 0;
  const have = new Set(wordsOf(other));
  let shared = 0;
  for (const w of want) if (have.has(w)) shared += 1;
  return shared / want.size;
}

/** A suggestion this close to a kept or suggested memory is not made again. */
export const ALREADY_KNOWN_AT = 0.6;
