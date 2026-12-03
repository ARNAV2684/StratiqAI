/**
 * S12.2.3, S12.2.5 · The founder's memory commands in chat: "remember that…", "forget that…", "… is no longer
 * true", and their yes or no to Nova's one question (docs/ai/memory-model.md).
 *
 * Arnav, 3 Dec 2026: forgetting is "Show it, ask once (Recommended)": Nova shows the memory it found and asks
 * "Forget it?", and only the person's yes forgets it. "Remember that…" replies "Say what it saved
 * (Recommended)".
 *
 * This file only reads the words. Nothing here calls a model, so a command costs nothing; the reply is built
 * from fixed sentences and the founder's own words, and still passes the number checker (S11.3).
 */
import { standInWords } from './fingerprint';

/** What Nova's last answer asked, carried on that answer so the person's next "yes" acts on the same memory. */
export type MemoryAction =
  | { action: 'confirm_forget'; memoryId: string }
  | { action: 'confirm_no_longer_true'; memoryId: string }
  | { action: 'confirm_replace'; memoryId: string; replacedById: string }
  | { action: 'remembered'; memoryId: string }
  | { action: 'forgotten'; memoryId: string }
  | { action: 'ended'; memoryId: string }
  | { action: 'kept'; memoryId: string }
  | { action: 'replaced'; memoryId: string; replacedById: string };

export type MemoryCommand =
  | { kind: 'remember'; text: string }
  | { kind: 'forget'; text: string }
  | { kind: 'no_longer_true'; text: string }
  | { kind: 'confirm'; answer: 'yes' | 'no'; asked: Extract<MemoryAction, { action: `confirm_${string}` }> };

/** The two options of Nova's one question, as the chat shows them. */
export const CONFIRM_OPTIONS = {
  confirm_forget: ['Yes, forget it', 'No, keep it'],
  confirm_no_longer_true: ['Yes, it’s no longer true', 'No, it still is'],
  confirm_replace: ['Yes, keep the new one', 'No, keep the old one'],
} as const;

const LEAD = String.raw`^\s*(?:nova[,:]?\s+)?(?:please\s+)?`;
const REMEMBER = new RegExp(`${LEAD}(?:remember|note|keep in mind)(?:\\s+that|\\s*:)\\s+(.+)$`, 'is');
const FORGET = new RegExp(`${LEAD}forget(?:\\s+that|\\s+about|\\s*:)\\s+(.+)$`, 'is');
const NO_LONGER_LEAD =
  /^\s*(?:that(?:'|’)?s|that is|it(?:'|’)?s|it is)\s+no longer true\b[\s.,:;!—–-]*(.*)$/is;
const NO_LONGER_TAIL = /^\s*(.+?)\s+(?:is|are)\s+(?:no longer true|not true any ?more)[\s.!]*$/is;
const YES = /^\s*(?:yes|yep|yeah|yup|sure|ok(?:ay)?|correct|do it|go ahead)\b/i;
const NO = /^\s*(?:no|nope|nah|cancel|don(?:'|’)?t|keep it)\b/i;

/** The words of a command, tidied: surrounding quotes and a trailing full stop go, the rest stays as written. */
function tidy(text: string): string {
  return text
    .trim()
    .replace(/^["“'‘]+|["”'’]+$/g, '')
    .replace(/[.!]+$/, '')
    .trim();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One of Nova's questions, carrying the id(s) it asks about (read back from a saved answer, so checked). */
const isConfirm = (a: MemoryAction): a is Extract<MemoryAction, { action: `confirm_${string}` }> =>
  typeof a === 'object' &&
  a !== null &&
  Object.hasOwn(CONFIRM_OPTIONS, a.action) &&
  UUID.test(String(a.memoryId)) &&
  (a.action !== 'confirm_replace' || UUID.test(String(a.replacedById)));

/**
 * Reads a question as a memory command, or null when it's an ordinary question for Nova. `lastAction` is the
 * memory action on Nova's newest answer in this chat, if any: only then can a "yes" or "no" be an answer to it.
 * Commands are read only in their clear form at the start of the message.
 */
export function parseMemoryCommand(question: string, lastAction: MemoryAction | null): MemoryCommand | null {
  // A question is never a command: "remember that time we hired Sam?" goes to Nova.
  if (question.trim().endsWith('?')) return null;
  if (lastAction && isConfirm(lastAction)) {
    const [yes, no] = CONFIRM_OPTIONS[lastAction.action];
    const q = question.trim();
    if (q === yes || YES.test(q)) return { kind: 'confirm', answer: 'yes', asked: lastAction };
    if (q === no || NO.test(q)) return { kind: 'confirm', answer: 'no', asked: lastAction };
  }
  const remember = REMEMBER.exec(question);
  if (remember) return { kind: 'remember', text: tidy(remember[1]!) };
  const forget = FORGET.exec(question);
  if (forget) return { kind: 'forget', text: tidy(forget[1]!) };
  const lead = NO_LONGER_LEAD.exec(question);
  if (lead) return { kind: 'no_longer_true', text: tidy(lead[1] ?? '') };
  const tail = NO_LONGER_TAIL.exec(question);
  if (tail) return { kind: 'no_longer_true', text: tidy(tail[1]!) };
  return null;
}

/**
 * Which of ADR-0095's kinds a remembered sentence is, from its words alone. A guess the person can change on
 * the Memory page; anything unclear is "context".
 */
export function memoryKindFor(text: string): 'plan' | 'assumption' | 'preference' | 'context' {
  const t = text.toLowerCase();
  if (/\b(prefer|always|never|don(?:'|’)?t (?:show|tell|use)|please (?:show|use))\b/.test(t))
    return 'preference';
  if (/\b(assum|expect|should|likely|probably|estimate|forecast)\w*/.test(t)) return 'assumption';
  if (/\b(plan|will|going to|intend|aim|next (?:month|quarter|year)|by (?:q[1-4]|the end))\b/.test(t))
    return 'plan';
  return 'context';
}

/** How many of a sentence's words a memory shares, as a share of the sentence's words (0 to 1). */
export function wordOverlap(sentence: string, memory: string): number {
  const want = new Set(standInWords(sentence).filter((w) => !STOP.has(w)));
  if (want.size === 0) return 0;
  const have = new Set(standInWords(memory));
  let shared = 0;
  for (const w of want) if (have.has(w)) shared += 1;
  return shared / want.size;
}

/** At least this share of the sentence's words before a memory counts as the one meant. */
export const MATCH_AT_LEAST = 0.5;

/** The memory a sentence most likely means, or null when none shares enough of its words. Ties: the newest. */
export function closestMemory<T extends { id: string; body: string | null; createdAt: string }>(
  sentence: string,
  memories: readonly T[],
): T | null {
  let best: { m: T; score: number } | null = null;
  for (const m of memories) {
    if (!m.body) continue;
    const score = wordOverlap(sentence, m.body);
    if (score < MATCH_AT_LEAST) continue;
    if (!best || score > best.score || (score === best.score && m.createdAt > best.m.createdAt))
      best = { m, score };
  }
  return best?.m ?? null;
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
