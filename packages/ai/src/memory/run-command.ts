/**
 * S12.2.3, S12.2.5 · Answering the founder's memory commands in chat, without a model (so a command costs
 * nothing). Arnav, 3 Dec 2026: "Show it, ask once (Recommended)" for forgetting, and "Say what it saved
 * (Recommended)" for remembering.
 *
 * - Every write acts for the person: the server's client carries them in `x-sq-actor`, so the database's role
 *   lock applies (viewers are refused) and the audit log names them. Reads use the person's own client, so the
 *   table's policy decides what they see.
 * - "Forget that…" and "… is no longer true" show the memory found and ask once; only a yes acts, and only on
 *   the memory that question carried, read again first (still kept, still current, still this company's).
 * - S12.2.5: a new memory that shares at least `REPLACE_AT_LEAST` of its words with a kept memory of the same
 *   kind is saved, and Nova asks once whether it replaces the old one (the newer wins on a yes). On the free
 *   stand-in that is all "contradicts" means; a model's check is a paid call and waits for Arnav's yes.
 * - Every reply is fixed sentences around at most one exact quote (the founder's words, or the memory's), and
 *   passes the number checker with that quote as its only source. Nothing here widens what the checker
 *   accepts: an ordinary answer still can't take a number from a memory.
 */
import { createDefaultChecker } from '../checker/check';
import type { CheckedText } from '../checker/contract';
import { ZERO_USAGE } from '../config';
import type { Answer } from '../pipeline/answer';
import type { PipelineEvent } from '../pipeline/ask';
import {
  CONFIRM_OPTIONS,
  closestMemory,
  memoryKindFor,
  wordOverlap,
  type MemoryAction,
  type MemoryCommand,
} from './commands';

/** S12.2.5 · At least this share of a new memory's words, shared with a kept one of the same kind, asks once. */
export const REPLACE_AT_LEAST = 0.6;

export const MEMORY_COMMAND_MODEL = 'memory-command';
export const MEMORY_COMMAND_VERSION = 'memory-commands.v1';

/**
 * The memory a command may find or act on: what it reads of `@stratiq/db/memories`' `Memory`. Nova's own code
 * may not import that package (the import wall `ai-reads-saved-runs`), so the chat route builds these
 * (`memoryCommandDeps` in `@stratiq/db/memories`) and hands them in; `run-command.contract.test.ts` holds the
 * two shapes together.
 */
export interface CommandMemory {
  id: string;
  kind: string;
  status: string;
  body: string | null;
  validTo: string | null;
  replacedById: string | null;
  createdAt: string;
}

type MemoryKindName = 'decision' | 'assumption' | 'plan' | 'context' | 'preference' | 'summary';

/** By the person's own client: the table's policy decides what comes back. */
export interface MemoryCommandReads {
  list(input: { companyId: string; kinds?: MemoryKindName[] }): Promise<CommandMemory[]>;
  byIds(input: { companyId: string; ids: string[] }): Promise<CommandMemory[]>;
}

/** By the server's client acting for the person (`x-sq-actor`): the role lock applies to every write. */
export interface MemoryCommandWrites {
  remember(input: {
    companyId: string;
    userId: string;
    memory: { kind: MemoryKindName; body: string };
    from: { kind: 'chat'; conversationId: string; messageId?: string | null; quote: string };
  }): Promise<string>;
  forget(input: { companyId: string; memoryId: string }): Promise<boolean>;
  end(input: { companyId: string; memoryId: string; validTo: string }): Promise<boolean>;
  replace(input: {
    companyId: string;
    memoryId: string;
    replacedById: string;
    validTo: string;
  }): Promise<boolean>;
}

export interface MemoryCommandDeps {
  companyId: string;
  userId: string;
  reads: MemoryCommandReads;
  writes: MemoryCommandWrites;
}

/** The longest memory and the longest sentence it keeps (the database's `BODY_MAX` and `QUOTE_MAX`). */
export const COMMAND_BODY_MAX = 1000;
export const COMMAND_QUOTE_MAX = 1000;

export interface MemoryCommandInput {
  memory: MemoryCommandDeps;
  /** The question as the person typed it: a remembered memory keeps it as its sentence. */
  question: string;
  conversationId: string;
  /** The question's saved message. */
  questionId: string;
  now: () => Date;
}

/** The fixed sentences. None holds a digit (tested), so any number in a reply is the quote's. */
export const SAY = {
  remembered: ['Got it. I’ll remember: ', '. You can change it on the Memory page.'],
  rememberedPlain: 'Got it. I’ll remember that. You can change it on the Memory page.',
  alreadyKnown: ['I already remember that: ', '.'],
  alreadyKnownPlain: 'I already remember that.',
  replaceAsk: ['I’ve saved it. It sounds like it replaces this: ', '. Keep the new one?'],
  replaceAskPlain: 'I’ve saved it. It sounds like it replaces something I remember. Keep the new one?',
  forgetAsk: ['Forget this one? ', ''],
  forgetAskPlain: 'I found a memory like that. Forget it?',
  endAsk: ['Is this no longer true? ', ''],
  endAskPlain: 'I found a memory like that. Is it no longer true?',
  whatToRemember: 'Tell me what to remember, for example: “Remember that we sell annual plans only.”',
  whichOne: 'Which memory do you mean? For example: “Forget that we’re hiring in March.”',
  tooLong: 'That’s too long for one memory. Try a shorter sentence.',
  notFound: 'I couldn’t find a memory like that. You can see everything I remember on the Memory page.',
  changed: 'That memory has already changed, so I’ve left it as it is.',
  forgotten: 'Done. I’ve forgotten it.',
  ended: 'Done. I’ll treat it as no longer true from today. It stays in the history on the Memory page.',
  replaced: 'Done. I’ll go by the new one from now on.',
  keptOld: 'OK. I’ll keep the old one.',
  leftAsIs: 'OK. I’ve left it as it is.',
  noRight: 'Only the company’s owners, admins and members can change what I remember.',
  paused: 'Memory is paused, so I didn’t save that. You can turn it back on from the Memory page.',
  replaceFailed:
    'I couldn’t mark the old one as replaced, so I’m keeping both for now. You can change them on the Memory page.',
} as const;

const today = (now: () => Date) => now().toISOString().slice(0, 10);

/** Kept and current: what a command may find or act on. */
const isCurrent = (m: CommandMemory) =>
  (m.status === 'confirmed' || m.status === 'edited') && m.validTo === null && m.replacedById === null;

type Reply = {
  text: CheckedText;
  kind?: Answer['kind'];
  memory?: MemoryAction;
  clarify?: { question: string; options: string[] };
  steps: string[];
};

/**
 * Fixed words around one exact quote, passed through the number checker with that quote as its only source.
 * If the check ever fails, the plain sentence (no quote) is said instead.
 */
function quoted(parts: readonly [string, string], quote: string, plain: string): CheckedText {
  const text = `${parts[0]}${quote}${parts[1]}`;
  const result = createDefaultChecker().check({ text, packs: [], founderMessages: [quote] });
  return result.ok ? result.text : fixed(plain);
}

/** A fixed sentence, through the checker with no source at all: it holds no number, so it always passes. */
function fixed(text: string): CheckedText {
  const result = createDefaultChecker().check({ text, packs: [], founderMessages: [] });
  if (!result.ok) throw new Error("a memory command's fixed sentence holds a number");
  return result.text;
}

/** The database refused for want of a role (a `DbError` with Postgres' 42501), read by shape across the wall. */
const isNoRight = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === '42501';
/** S12.4.2: the store's refusal of a new memory while memory is paused (`DbError` code `memory_paused`). */
const isPaused = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'memory_paused';

async function reply(command: MemoryCommand, input: MemoryCommandInput): Promise<Reply> {
  const { memory } = input;
  const { companyId, userId } = memory;

  if (command.kind === 'remember') {
    const text = command.text;
    if (!text) return { text: fixed(SAY.whatToRemember), steps: ['Read your message.'] };
    if (text.length > COMMAND_BODY_MAX || input.question.length > COMMAND_QUOTE_MAX)
      return { text: fixed(SAY.tooLong), steps: ['Read your message.'] };
    const kind = memoryKindFor(text);
    const kept = (await memory.reads.list({ companyId, kinds: [kind] })).filter(isCurrent);
    const same = kept.find((m) => m.body?.trim().toLowerCase() === text.toLowerCase());
    if (same)
      return {
        text: quoted(SAY.alreadyKnown, same.body!, SAY.alreadyKnownPlain),
        steps: ['Read your memories.', 'Checked every number against what you typed.'],
      };
    const older = closestMemory(text, kept);
    const memoryId = await memory.writes.remember({
      companyId,
      userId,
      memory: { kind, body: text },
      from: {
        kind: 'chat',
        conversationId: input.conversationId,
        messageId: input.questionId,
        quote: input.question,
      },
    });
    if (older && older.body && wordOverlap(text, older.body) >= REPLACE_AT_LEAST) {
      const ask = quoted(SAY.replaceAsk, older.body, SAY.replaceAskPlain);
      return {
        kind: 'clarify',
        text: ask,
        clarify: { question: ask, options: [...CONFIRM_OPTIONS.confirm_replace] },
        memory: { action: 'confirm_replace', memoryId: older.id, replacedById: memoryId },
        steps: [
          'Saved it to your memories.',
          'Found one it may replace.',
          'Checked every number against what you typed.',
        ],
      };
    }
    return {
      text: quoted(SAY.remembered, text, SAY.rememberedPlain),
      memory: { action: 'remembered', memoryId },
      steps: ['Saved it to your memories.', 'Checked every number against what you typed.'],
    };
  }

  if (command.kind === 'forget' || command.kind === 'no_longer_true') {
    if (!command.text) return { text: fixed(SAY.whichOne), steps: ['Read your message.'] };
    const kept = (await memory.reads.list({ companyId })).filter(isCurrent);
    const found = closestMemory(command.text, kept);
    if (!found || !found.body) return { text: fixed(SAY.notFound), steps: ['Read your memories.'] };
    const forget = command.kind === 'forget';
    const ask = forget
      ? quoted(SAY.forgetAsk, `“${found.body}”`, SAY.forgetAskPlain)
      : quoted(SAY.endAsk, `“${found.body}”`, SAY.endAskPlain);
    const action = forget ? 'confirm_forget' : 'confirm_no_longer_true';
    return {
      kind: 'clarify',
      text: ask,
      clarify: { question: ask, options: [...CONFIRM_OPTIONS[action]] },
      memory: { action, memoryId: found.id },
      steps: ['Read your memories.', 'Found the closest one.', 'Checked every number against the memory.'],
    };
  }

  // A yes or no to the one question this chat's newest answer asked.
  const { asked, answer } = command;
  const ids = asked.action === 'confirm_replace' ? [asked.memoryId, asked.replacedById] : [asked.memoryId];
  const now = await memory.reads.byIds({ companyId, ids });
  const target = now.find((m) => m.id === asked.memoryId);
  const steps = ['Read the memory again.'];
  if (!target || !isCurrent(target)) return { text: fixed(SAY.changed), steps };

  try {
    if (asked.action === 'confirm_replace') {
      const newer = now.find((m) => m.id === asked.replacedById);
      if (!newer || !isCurrent(newer)) return { text: fixed(SAY.changed), steps };
      if (answer === 'yes') {
        // The new memory was saved first (with the question); now the old one points to it. If that fails,
        // say so plainly: both stay kept, and nothing claims the replace happened.
        const ok = await memory.writes
          .replace({
            companyId,
            memoryId: asked.memoryId,
            replacedById: asked.replacedById,
            validTo: today(input.now),
          })
          .catch((error: unknown) => {
            if (isNoRight(error)) throw error;
            return false;
          });
        return ok
          ? { text: fixed(SAY.replaced), memory: { action: 'replaced', ...pick(asked) }, steps }
          : { text: fixed(SAY.replaceFailed), steps };
      }
      const ok = await memory.writes.forget({ companyId, memoryId: asked.replacedById });
      return ok
        ? { text: fixed(SAY.keptOld), memory: { action: 'kept', memoryId: asked.memoryId }, steps }
        : { text: fixed(SAY.changed), steps };
    }
    if (answer === 'no')
      return { text: fixed(SAY.leftAsIs), memory: { action: 'kept', memoryId: asked.memoryId }, steps };
    if (asked.action === 'confirm_forget') {
      const ok = await memory.writes.forget({ companyId, memoryId: asked.memoryId });
      return ok
        ? { text: fixed(SAY.forgotten), memory: { action: 'forgotten', memoryId: asked.memoryId }, steps }
        : { text: fixed(SAY.changed), steps };
    }
    const ok = await memory.writes.end({ companyId, memoryId: asked.memoryId, validTo: today(input.now) });
    return ok
      ? { text: fixed(SAY.ended), memory: { action: 'ended', memoryId: asked.memoryId }, steps }
      : { text: fixed(SAY.changed), steps };
  } catch (error) {
    if (isNoRight(error)) return { text: fixed(SAY.noRight), steps };
    throw error;
  }
}

const pick = (a: { memoryId: string; replacedById: string }) => ({
  memoryId: a.memoryId,
  replacedById: a.replacedById,
});

/**
 * Answers a memory command as Nova's pipeline answers a question: one `answer_delta` with the whole checked
 * text, then the answer. No model is called, so its cost and usage are zero.
 */
export async function* runMemoryCommand(
  command: MemoryCommand,
  input: MemoryCommandInput,
): AsyncGenerator<PipelineEvent, Answer> {
  const started = input.now().getTime();
  let r: Reply;
  try {
    r = await reply(command, input);
  } catch (error) {
    if (isPaused(error)) r = { text: fixed(SAY.paused), steps: ['Read your message.'] };
    else if (isNoRight(error)) r = { text: fixed(SAY.noRight), steps: ['Read your message.'] };
    else throw error;
  }
  const steps = r.steps;
  const answer: Answer = {
    kind: r.kind ?? 'answer',
    text: r.text,
    sources: { runIds: [], factIds: [], rows: [] },
    dataAsOf: null,
    lastSyncedAt: null,
    missing: [],
    confidence: 'normal',
    steps,
    tiles: [],
    suggestions: [],
    ...(r.clarify ? { clarify: r.clarify } : {}),
    ...(r.memory ? { memory: r.memory } : {}),
    meta: {
      model: MEMORY_COMMAND_MODEL,
      standIn: false,
      promptVersion: MEMORY_COMMAND_VERSION,
      steps: 0,
      toolCalls: [],
      usage: ZERO_USAGE,
      costMicroUsd: 0,
      durationMs: input.now().getTime() - started,
      checker: { attempts: 1, passedFirstTime: true },
    },
  };
  yield { type: 'answer_delta', text: answer.text };
  yield { type: 'answer', answer };
  return answer;
}
