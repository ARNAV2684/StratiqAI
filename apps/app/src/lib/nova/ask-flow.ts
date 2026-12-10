import 'server-only';
/**
 * S11.4.1 · What happens when someone asks Nova a question, apart from the web plumbing (the route is
 * `app/api/nova/ask/route.ts`). Everything outside is passed in, so the tests run the same steps without a
 * database or a network.
 *
 * A signed-in member (docs/ai/wiring.md, sections 2, 4 and 5):
 * 1. a bad body is refused (400) and a signed-out visitor too (401); someone in no company gets 403;
 * 2. the limits are asked first (`decideAsk`): the company's monthly budget, then the person's minute and day;
 *    a no is 429 with `Retry-After`;
 * 3. a chat named in the body must be the person's own and not deleted (404 otherwise);
 * 4. one question at a time per person: a second one while the first is still answering is 429;
 * 5. the question is counted (`recordAsk`), the chat is started or continued, and the question saved;
 * 6. Nova answers through the whole pipeline (`askCfo`), with the chat's newest turns and their fact packs,
 *    so numbers already read can still be said; only checked text streams;
 * 7. the answer is saved with its fact packs and runs; the question's cost is recorded once, whatever
 *    happened (saved, failed part-way, or the tab closed), from what the model actually used.
 *
 * The practice tour (no sign-in) reads only the practice company, saves nothing and uses the free stand-in.
 * It keeps no chats on the server, so the browser sends the visit's earlier turns with a follow-up.
 *
 * A company is never named in the request: it comes from the person's membership (`member.companyId`).
 */
import {
  ZERO_USAGE,
  addUsage,
  askCfo,
  budgetMonth,
  costMicroUsd,
  createDefaultChecker,
  decideAsk,
  memoryContext,
  memoryNumberSources,
  outdatedFollowUp,
  parseMemoryCommand,
  recallMemories,
  recalledRefs,
  runMemoryCommand,
  saveFreshFingerprints,
  type Answer,
  type CheckerLog,
  type FactPack,
  type MemoryCommand,
  type MemoryCommandDeps,
  type ModelClient,
  type PriorTurn,
  type RecallDeps,
  type RunReader,
  type TokenUsage,
} from '@stratiq/ai';
import type { ChatEvent, ChatRefusal, NovaAnswer } from './chat-types';
import { HISTORY_TURNS, PRACTICE_TURN_LIMIT, QUESTION_LIMIT } from './limits';

/** The longest question Nova takes (docs/ai/wiring.md, section 2). */
export const QUESTION_MAX = QUESTION_LIMIT;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Where a member's chat lives: the saved-chat tables (`@stratiq/db/conversations`), for one person. */
export interface ChatStore {
  /** This person's questions in the last day and the company's spend this month (section 4). */
  limitInputs(now: Date): Promise<{ previousAsksMs: number[]; spentThisMonthMicroUsd: number }>;
  /** True when the chat is this person's own and not deleted. */
  ownsShownChat(conversationId: string): Promise<boolean>;
  /**
   * The chat's earlier turns, oldest first, and the fact packs its answers read, and its newest answer
   * (S12.2.3: a yes or no answers only that).
   */
  turns(conversationId: string): Promise<{
    history: PriorTurn[];
    priorPacks: FactPack[];
    lastAnswer?: Answer | null;
    /** S12.3.5 · The memories this chat already asked "Is it no longer true?" about: ids only. */
    askedMemoryIds?: string[];
  }>;
  recordAsk(model: string): Promise<string>;
  startConversation(firstQuestion: string): Promise<string>;
  addQuestion(conversationId: string, question: string): Promise<string>;
  addAnswer(input: {
    conversationId: string;
    text: string;
    answer: Answer;
    factPacks: FactPack[];
    runIds: string[];
  }): Promise<string>;
  finishAsk(input: { usageId: string; costMicroUsd: number; messageId: string | null }): Promise<void>;
}

/**
 * S11.4.3 · The saved number an "Ask about this" question is about: the run the page showed, and the number's
 * metric, period and case. Arnav, 2 Dec 2026: "Answer that number, say if it changed". Only words go to the
 * model (`aboutContext`); the run id is compared with the latest run, never read by itself.
 */
export interface AskAbout {
  run_id: string;
  metric: string;
  period: string;
  scenario: string;
}

export interface AskBody {
  question: string;
  conversationId?: string;
  /** The practice tour only: this visit's earlier turns, oldest first. A member's come from the database. */
  history?: PriorTurn[];
  about?: AskAbout;
}

const RUN_ID = /^[A-Za-z0-9_.:-]{1,100}$/;
const METRIC = /^[a-z][a-z0-9_]{0,63}(:[A-Za-z0-9_.:-]{1,120})?$/;
const PERIOD = /^(as-of|\d{4}-(0[1-9]|1[0-2]))$/;
const SCENARIOS = new Set(['', 'base', 'best', 'worst', 'custom']);

function parseAbout(raw: unknown): AskAbout | 'bad' | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const { run_id, metric, period, scenario } = o;
  if (
    typeof run_id !== 'string' ||
    !RUN_ID.test(run_id) ||
    typeof metric !== 'string' ||
    !METRIC.test(metric) ||
    typeof period !== 'string' ||
    !PERIOD.test(period) ||
    typeof scenario !== 'string' ||
    !SCENARIOS.has(scenario)
  )
    return 'bad';
  return { run_id, metric, period, scenario };
}

/**
 * The note placed after Nova's instructions for an "Ask about this" question: which saved number it is about,
 * and, when newer numbers have been saved since the page opened, that the answer uses those. Built only from
 * the checked fields above, so it is safe to send.
 */
export function aboutContext(about: AskAbout, refreshed: boolean): string {
  const kase = about.scenario ? `, case ${about.scenario}` : '';
  return [
    `The founder pressed "Ask about this" on one saved number: metric ${about.metric}, period ${about.period}${kase}.`,
    'Answer about that number first, whatever the wording of the question.',
    ...(refreshed
      ? ['The page showed an earlier saved run. Answer from the latest saved run, the one your tools read.']
      : []),
  ].join(' ');
}

/**
 * Fix (5 Dec 2026) · Placed after Nova's instructions when a chat's earlier answers read an older saved run.
 * Fixed text, so it is safe to send.
 */
export const CHAT_NEWER_CONTEXT =
  'Newer numbers were saved since some earlier answers in this chat. Answer only from the latest saved run, the one your tools read, and do not repeat figures from those earlier answers.';

/**
 * Fix (5 Dec 2026) · Which earlier fact packs in a chat may still supply figures. Found on Sandbox Co: a chat
 * begun before a new QuickBooks sync answered its follow-up from the old run and the new one together, since
 * every earlier pack went back to the number checker.
 *
 * - When every earlier pack from a standard run is from the latest run (or there is no latest run to compare
 *   with), the packs are passed on as they are: the very same array.
 * - Otherwise only packs stamped with the latest run stay. Unstamped ones (sync status) and Custom what-if ones
 *   go too: the tools read them again if they are needed. A Custom run's own id never counts as "older".
 * - `firstSinceNewer`: no earlier answer has read the latest run yet, so this answer says once that the numbers
 *   were refreshed (Arnav, 5 Dec 2026: "Two wordings").
 */
export function freshPriorPacks(
  priorPacks: FactPack[],
  latestRunId: string | null,
): { packs: FactPack[]; dropped: boolean; firstSinceNewer: boolean } {
  const older = (p: FactPack) => p.stamp?.runKind === 'standard' && p.stamp.runId !== latestRunId;
  if (latestRunId === null || !priorPacks.some(older))
    return { packs: priorPacks, dropped: false, firstSinceNewer: false };
  const packs = priorPacks.filter((p) => p.stamp?.runId === latestRunId);
  return { packs, dropped: true, firstSinceNewer: packs.length === 0 };
}

interface Common {
  reader: RunReader;
  model: ModelClient;
  /** The real clock: the limits and the saved times. */
  now: () => Date;
  /**
   * The clock the answer is judged by ("how sure", the data's age). The practice company's is fixed on the
   * morning after its run (`PRACTICE_NOW`); everyone else's is `now`.
   */
  answerNow?: () => Date;
  checkerLog?: CheckerLog;
  /** Called when saving fails after Nova answered (error monitoring); the answer is still shown. */
  onSaveError?: (error: unknown) => void;
  /** S12.2.3 · A signed-in member's memory commands; absent on the practice tour and for the practice company. */
  memory?: MemoryCommandDeps;
  /**
   * S12.3.3 · Finding the memories that fit a question, as the person; absent on the practice tour and for the
   * practice company.
   */
  recall?: RecallDeps;
}

/**
 * Who is answering right now, by person, and since when. One server's memory, so it holds a person to one
 * question at a time on that server; the database's limits still hold across servers.
 */
export type InFlight = Map<string, number>;

const IN_FLIGHT: InFlight = new Map();

/** Longer than the route may run (60 s), so a stuck entry never locks a person out. */
const IN_FLIGHT_STALE_MS = 90_000;

export type AskFlowDeps =
  | (Common & { mode: 'practice'; companyId: string })
  | (Common & {
      mode: 'member';
      /** Null when signed out; `companyId` null when the person is in no company. */
      member: { userId: string; companyId: string | null } | null;
      store: ChatStore;
      /** Tests pass their own; the route uses the server's. */
      inFlight?: InFlight;
    });

export type AskOutcome =
  | {
      kind: 'refused';
      status: 400 | 401 | 403 | 404 | 429;
      headers?: Record<string, string>;
      body: ChatRefusal;
    }
  | { kind: 'stream'; events: AsyncGenerator<ChatEvent> };

/**
 * The request body: a question of 1 to 2,000 characters, optionally the chat it continues, and (read only on
 * the practice tour) up to the last 12 earlier turns.
 */
export function parseAskBody(
  raw: unknown,
): { ok: true; body: AskBody } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const o = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const question = typeof o.question === 'string' ? o.question.trim() : '';
  if (!question) errors.question = 'Type a question first.';
  else if (question.length > QUESTION_MAX)
    errors.question = 'That question is too long. Try asking about one number at a time.';
  const id = o.conversationId;
  if (id !== undefined && id !== null && (typeof id !== 'string' || !UUID.test(id)))
    errors.conversationId = 'That chat couldn’t be found.';
  const history = parseHistory(o.history);
  if (history === 'bad') errors.history = 'The earlier messages couldn’t be read.';
  const about = parseAbout(o.about);
  if (about === 'bad') errors.about = 'The number this question is about couldn’t be read.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    body: {
      question,
      ...(typeof id === 'string' ? { conversationId: id } : {}),
      ...(history && history !== 'bad' ? { history } : {}),
      ...(about && about !== 'bad' ? { about } : {}),
    },
  };
}

function parseHistory(raw: unknown): PriorTurn[] | 'bad' | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!Array.isArray(raw) || raw.length > HISTORY_TURNS) return 'bad';
  const turns: PriorTurn[] = [];
  for (const t of raw) {
    const o = typeof t === 'object' && t !== null ? (t as Record<string, unknown>) : {};
    if ((o.role !== 'user' && o.role !== 'assistant') || typeof o.text !== 'string') return 'bad';
    const text = o.text.trim();
    if (!text || text.length > PRACTICE_TURN_LIMIT) return 'bad';
    turns.push({ role: o.role, text });
  }
  return turns;
}

const refuse = (
  status: 400 | 401 | 403 | 404 | 429,
  code: string,
  message: string,
  extra: Partial<ChatRefusal> = {},
  headers?: Record<string, string>,
): AskOutcome => ({
  kind: 'refused',
  status,
  body: { ok: false, code, message, ...extra },
  ...(headers ? { headers } : {}),
});

/** The answer as the browser gets it: the pipeline's shape without its bookkeeping. */
export function toNovaAnswer(a: Answer): NovaAnswer {
  const { meta, ...rest } = a;
  return { ...rest, meta: { model: meta.model, standIn: meta.standIn, promptVersion: meta.promptVersion } };
}

export const INTERNAL_MESSAGE = 'Nova couldn’t finish that answer. Please try again in a moment.';

export async function prepareAsk(raw: unknown, deps: AskFlowDeps): Promise<AskOutcome> {
  if (deps.mode === 'member') {
    if (!deps.member) return refuse(401, 'signed_out', 'Sign in first.');
    if (!deps.member.companyId) return refuse(403, 'no_company', 'You’re not part of a company yet.');
  }
  const parsed = parseAskBody(raw);
  if (!parsed.ok) return refuse(400, 'bad_request', 'Check the question.', { errors: parsed.errors });
  const { question } = parsed.body;
  const about = parsed.body.about ? { about: parsed.body.about } : {};

  if (deps.mode === 'practice') {
    // The tour saves nothing: a chat id from the body is ignored, and its earlier turns come from the browser
    // (the stand-in answers, so nothing in them reaches a charged model).
    const history = parsed.body.history;
    return {
      kind: 'stream',
      events: answer(
        { question, ...(history ? { history } : {}), ...about },
        deps,
        deps.companyId,
        null,
        () => {},
      ),
    };
  }

  const companyId = deps.member!.companyId!;
  const now = deps.now();
  const decision = decideAsk({ ...(await deps.store.limitInputs(now)), nowMs: now.getTime() });
  if (!decision.allowed) {
    const seconds = Math.max(1, Math.ceil(decision.retryAfterMs / 1000));
    return refuse(429, decision.code, decision.message, {}, { 'Retry-After': String(seconds) });
  }

  const inFlight = deps.inFlight ?? IN_FLIGHT;
  const who = `${companyId}:${deps.member!.userId}`;
  const since = inFlight.get(who);
  if (since !== undefined && now.getTime() - since < IN_FLIGHT_STALE_MS)
    return refuse(
      429,
      'still_answering',
      'Nova is still answering your last question.',
      {},
      { 'Retry-After': '5' },
    );
  const stamp = now.getTime();
  inFlight.set(who, stamp);
  const release = () => {
    if (inFlight.get(who) === stamp) inFlight.delete(who);
  };

  try {
    let conversationId = parsed.body.conversationId ?? null;
    if (conversationId && !(await deps.store.ownsShownChat(conversationId))) {
      release();
      return refuse(404, 'no_such_chat', 'That chat couldn’t be found. It may have been deleted.');
    }

    const earlier = conversationId ? await deps.store.turns(conversationId) : { history: [], priorPacks: [] };
    const usageId = await deps.store.recordAsk(deps.model.id);
    conversationId ??= await deps.store.startConversation(question);
    const questionId = await deps.store.addQuestion(conversationId, question);
    // S12.2.3 · A memory command is answered without a model; a yes or no only answers this chat's newest answer.
    const command = deps.memory ? parseMemoryCommand(question, earlier.lastAnswer?.memory ?? null) : null;

    return {
      kind: 'stream',
      events: answer(
        {
          question,
          conversationId,
          history: earlier.history,
          priorPacks: earlier.priorPacks,
          ...about,
          ...(earlier.askedMemoryIds?.length ? { askedMemoryIds: earlier.askedMemoryIds } : {}),
          ...(command ? { command: { command, questionId } } : {}),
        },
        deps,
        companyId,
        { store: deps.store, usageId, conversationId },
        release,
      ),
    };
  } catch (error) {
    release();
    throw error;
  }
}

/** The model, adding up what each of its turns used, so a failure part-way still records what was spent. */
export function metered(model: ModelClient): { client: ModelClient; costMicroUsd: () => number } {
  let usage: TokenUsage = ZERO_USAGE;
  return {
    client: {
      id: model.id,
      standIn: model.standIn,
      async *stream(request) {
        for await (const e of model.stream(request)) {
          if (e.type === 'done') usage = addUsage(usage, e.usage);
          yield e;
        }
      },
    },
    costMicroUsd: () => (model.standIn ? 0 : costMicroUsd(model.id, usage)),
  };
}

async function* answer(
  input: {
    question: string;
    conversationId?: string;
    history?: PriorTurn[];
    priorPacks?: FactPack[];
    about?: AskAbout;
    /** S12.2.3 · The memory command this question is, with the question's saved message. */
    command?: { command: MemoryCommand; questionId: string };
    /** S12.3.5 · The memories this chat already asked about ("Once per chat"). */
    askedMemoryIds?: string[];
  },
  deps: Common,
  companyId: string,
  saving: { store: ChatStore; usageId: string; conversationId: string } | null,
  release: () => void,
): AsyncGenerator<ChatEvent> {
  // Only the packs this question's tools read are saved with its answer; earlier ones are already saved.
  const packs: FactPack[] = [];
  const model = metered(deps.model);
  const { about, command, askedMemoryIds, ...asked } = input;
  let messageId: string | null = null;
  try {
    if (saving) yield { type: 'chat', conversationId: saving.conversationId };
    // "Say if it changed": newer numbers saved since the page opened. Only compared, never read by its id.
    const refreshed = about
      ? await deps.reader
          .latestRun(companyId, 'standard')
          .then((latest) => latest !== null && latest.runId !== about.run_id)
      : false;
    // Fix (5 Dec 2026) · A chat's figures from an older run stop counting once newer numbers are saved. Read
    // only when an earlier answer read a saved run; a failed read leaves the chat as it was.
    const fresh =
      saving && !command && asked.priorPacks?.some((p) => p.stamp)
        ? freshPriorPacks(
            asked.priorPacks,
            await deps.reader
              .latestRun(companyId, 'standard')
              .then((latest) => latest?.runId ?? null)
              .catch((error: unknown) => {
                deps.onSaveError?.(error);
                return null;
              }),
          )
        : null;
    if (fresh?.dropped) asked.priorPacks = fresh.packs;
    // S12.3.3–S12.3.5 · The memories that fit this question, as background. A failed recall never fails the answer.
    const recalled =
      deps.recall && saving && !command
        ? await recallMemories(asked.question, deps.recall, (deps.answerNow ?? deps.now)()).catch(
            (error: unknown) => {
              deps.onSaveError?.(error);
              return null;
            },
          )
        : null;
    const context = [
      about ? aboutContext(about, refreshed) : null,
      fresh?.dropped ? CHAT_NEWER_CONTEXT : null,
      recalled ? memoryContext(recalled) : null,
    ]
      .filter((c): c is string => !!c)
      .join('\n\n');
    const followUp = recalled ? outdatedFollowUp(recalled, askedMemoryIds ?? []) : null;
    const run =
      command && deps.memory && saving
        ? runMemoryCommand(command.command, {
            memory: deps.memory,
            question: asked.question,
            conversationId: saving.conversationId,
            questionId: command.questionId,
            now: deps.now,
          })
        : askCfo(asked, {
            companyId,
            reader: deps.reader,
            model: model.client,
            checker: createDefaultChecker(),
            now: deps.answerNow ?? deps.now,
            // The time limit runs on the real clock, even when answers are dated at the tour's sample date.
            clock: () => deps.now().getTime(),
            onFactPack: (p) => packs.push(p),
            ...(deps.checkerLog ? { checkerLog: deps.checkerLog } : {}),
            ...(context ? { context } : {}),
            ...(recalled && recalledRefs(recalled).length > 0
              ? { memories: memoryNumberSources(recalled), recalled: recalledRefs(recalled) }
              : {}),
            ...(followUp ? { followUp } : {}),
          });
    for (;;) {
      const next = await run.next();
      if (next.done) break;
      const e = next.value;
      if (e.type === 'status') yield { type: 'status', stage: e.stage, message: e.message };
      else if (e.type === 'answer_delta') yield { type: 'answer_delta', text: e.text };
      else {
        const a = e.answer;
        if (saving) {
          try {
            messageId = await saving.store.addAnswer({
              conversationId: saving.conversationId,
              text: a.text,
              answer: a,
              factPacks: packs,
              runIds: a.sources.runIds,
            });
          } catch (error) {
            deps.onSaveError?.(error);
          }
        }
        yield {
          type: 'answer',
          conversationId: saving?.conversationId ?? null,
          messageId,
          answer: toNovaAnswer(a),
          ...(refreshed ? { refreshed: true } : {}),
          // "Ask about this"'s own note wins when both apply: it already says this answer uses the newer numbers.
          ...(fresh?.firstSinceNewer && !refreshed ? { newerSinceChat: true } : {}),
        };
      }
    }
    // The gte-small step: after the answer, keep the fingerprints recall made (gte-small only, this company's
    // memories only). Each failed save is reported; none fails the answer.
    if (recalled && deps.recall) await saveFreshFingerprints(recalled, deps.recall, deps.onSaveError);
  } catch (error) {
    deps.onSaveError?.(error);
    yield {
      type: 'error',
      code: 'internal',
      message: INTERNAL_MESSAGE,
      conversationId: saving?.conversationId ?? null,
    };
  } finally {
    // Once, whatever happened: answered and saved, a save that failed, a failure part-way, or the reader
    // stopping early. The cost is what the model used, so a failed answer's spend still counts.
    if (saving) {
      await saving.store
        .finishAsk({ usageId: saving.usageId, costMicroUsd: model.costMicroUsd(), messageId })
        .catch((error: unknown) => deps.onSaveError?.(error));
    }
    release();
  }
}

/** The month a company's AI spend is added up over (re-exported for the route's store). */
export const spendMonthFrom = (now: Date): string => budgetMonth(now).from;
