import { createDefaultChecker, rewriteRequest } from '../checker/check';
import { REWRITE_MARKER } from '../checker/contract';
import type {
  AnswerChecker,
  CheckerLog,
  CheckResult,
  FailedNumber,
  MemoryNumberSource,
} from '../checker/contract';
import { DEFAULT_QUESTION_LIMITS, ZERO_USAGE, addUsage, costMicroUsd } from '../config';
import type { QuestionLimits, TokenUsage } from '../config';
import type { Fact, FactPack, MissingKind } from '../facts/types';
import { formatFact } from '../facts/format';
import type { MemoryAction } from '../memory/commands';
import type { RecalledRef } from '../memory/recall';
import { collectTurn } from '../model/types';
import type { ModelClient, ModelMessage } from '../model/types';
import { PROMPT_VERSION, buildSystemPrompt } from '../prompts';
import type { RunReader } from '../run/reader';
import { createToolset } from '../tools/toolset';
import type { ToolResult } from '../tools/toolset';
import { CUSTOM_PREFIX, allFacts, allMissing, buildAnswer } from './answer';
import type { Answer, AnswerKind, AnswerMeta } from './answer';
import { hireWhatIfAsked, needsClarifying } from './clarify';
import { evidenceFrom, recordsFor, tilesFor, type Evidence } from './fuller';
import { visualsFor } from './visuals';
import type { Clarification } from './clarify';
import { offersFor } from './drafts';
import type { AnswerOffer } from './drafts';
import { INSTRUCTIONS_REFUSED, asksAboutCustom, classifyScope } from './scope';
import { repeatsInstructions } from '../safety/instructions';
import { redactSecrets } from '../safety/redact';
import { DEFAULT_PERSONA_NAME } from '../config';

/**
 * A tool result as the model reads it: each fact also carries `say`, its value written the way a founder
 * reads it ("+0.5%", "$736,461", "November 2027"). Polish item 13 (4 Dec 2026): on real Claude, growth
 * rates saved in parts per million came out as "5,236", because turning them into a percentage is
 * arithmetic the prompt forbids. The facts themselves, and what the checker compares, are unchanged.
 */
function forModel(result: ToolResult): ToolResult {
  if (!result.ok) return result;
  const say = (f: Fact) => ({ ...f, say: formatFact(f) });
  return {
    ...result,
    pack: { ...result.pack, facts: result.pack.facts.map(say), rules: result.pack.rules.map(say) },
  };
}

/**
 * The answer pipeline (S11.2.3): question → tool-use loop → draft → number checker → answer.
 *
 * The draft is never shown. Only text that has passed the checker is streamed to the founder
 * ("check, then stream", ADR-0091). While the tools run, the founder sees status events.
 */

export interface PriorTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AskInput {
  question: string;
  /** Earlier turns of this conversation, oldest first. */
  history?: PriorTurn[];
  /** Fact packs from earlier turns of this conversation: their numbers may still be said. */
  priorPacks?: FactPack[];
  conversationId?: string;
}

export interface AskDeps {
  /** The signed-in company. Fixed here; the model never sees or sets it. */
  companyId: string;
  reader: RunReader;
  model: ModelClient;
  /** The number checker. Defaults to the real one; there is no way to run without one. */
  checker?: AnswerChecker;
  now: () => Date;
  /**
   * Milliseconds, for the question's time limit; defaults to `now()`. The practice tour dates its answers at
   * its sample date (a `now` held still), so it passes the real clock here (fix, 10 Dec 2026).
   */
  clock?: () => number;
  persona?: string;
  limits?: Partial<QuestionLimits>;
  checkerLog?: CheckerLog;
  /** Extra context placed after the system prompt (memories, S12). Must already be safe to send. */
  context?: string;
  /** Numbers the founder stated in memories; allowed when attributed (S12.3.4). */
  memories?: MemoryNumberSource[];
  /**
   * S12.3.5 · One question about an outdated memory, at the end of an answer that asks nothing else (Arnav, 4 Dec
   * 2026: "Say it's outdated, ask"); added only if the whole text still passes the checker.
   */
  followUp?: { text: string; options: string[]; memory: MemoryAction };
  /** S12.3.4 · The memories given as background (ids and freshness only), carried on the answer. */
  recalled?: RecalledRef[];
  /** Called with every fact pack a tool returns (the eval's scorer, and later the conversation log). */
  onFactPack?: (pack: FactPack) => void;
  /** Everything sent to the model passes through this gate (S11.7.2). Defaults to `redactSecrets`. */
  gate?: (text: string) => string;
}

export type PipelineEvent =
  | { type: 'status'; stage: 'reading' | 'checking' | 'rewriting'; tool?: string; message: string }
  /** A piece of the checked answer. Never draft text. */
  | { type: 'answer_delta'; text: string }
  | { type: 'answer'; answer: Answer };

const TOOL_STATUS: Record<string, string> = {
  get_metric: 'Reading your numbers…',
  get_series: 'Reading the month-by-month numbers…',
  get_drivers: 'Looking at what changed…',
  get_source_rows: 'Opening the records behind the number…',
  get_scenarios: 'Reading the forecast scenarios…',
  get_assumptions: 'Reading your Custom assumptions…',
  get_decisions: 'Reading your decisions…',
  get_sync_status: 'Checking when your data last synced…',
  get_action_items: 'Reading your action items…',
};

/**
 * A model step stopped because its time ran out. Read from the step's own signal: the Anthropic SDK reports
 * the cut-off as `APIUserAbortError`, not `AbortError` (fix, 10 Dec 2026: signed-in founders saw "Nova
 * couldn't finish that answer" instead of the limit answer).
 */
const ranOutOfTime = (error: unknown, signal: AbortSignal): boolean =>
  signal.aborted ||
  (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError'));

export const DONT_KNOW = "I don't have that yet.";
const LIMIT_TEXT =
  "I couldn't finish that one in time. Try asking about one number at a time, for example your runway or your burn.";
const MODEL_DECLINED =
  "I can't help with that one. I can answer questions about your company's numbers: runway, burn, cash, revenue and what changed.";

const HELP =
  'I can answer questions about your runway, burn, cash, revenue, subscriptions, churn and what changed.';

/**
 * Both drafts failed the number checker (polish, 5 Dec 2026). The data was there; the wording wasn't
 * provable. So Nova says so in one plain line and offers a narrower question. The checker's reasons go to
 * the checker log for us, never to the founder.
 */
export const NOT_CHECKED =
  "I couldn't check that answer against your saved numbers, so I won't guess. Try asking about one number at a time, for example your runway, your cash or your burn.";

/**
 * The gaps that explain a missing answer: something not connected, not run, not saved or not built yet.
 * Notes about how a number was made (caps, non-USD rows, how Best and Worst are built) are not gaps; they
 * belong beside an answer, never in place of one (polish, 5 Dec 2026: they used to be listed here, all
 * joined into one long block).
 */
const GAPS: ReadonlySet<MissingKind> = new Set<MissingKind>([
  'source_not_connected',
  'no_run',
  'metric_unavailable',
  'no_saved_what_if',
  'no_decisions',
  'not_available_yet',
]);

/** "I don't have that yet", then what is missing and what would fix it, or what Nova can answer. */
export function dontKnowText(packs: FactPack[]): string {
  const lines = allMissing(packs)
    .filter((m) => GAPS.has(m.kind))
    .map((m) => (m.fix ? `${m.message} ${m.fix}` : m.message));
  const unavailable = packs.flatMap((p) => p.unavailable.map((u) => u.reason));
  const extra = [...new Set([...lines, ...unavailable])];
  return `${DONT_KNOW} ${extra.length > 0 ? extra.join(' ') : HELP}`;
}

const chunks = (text: string): string[] => text.match(/\S+\s*/g) ?? [];

export async function* askCfo(input: AskInput, deps: AskDeps): AsyncGenerator<PipelineEvent, Answer> {
  const limits = { ...DEFAULT_QUESTION_LIMITS, ...deps.limits };
  const gate = deps.gate ?? redactSecrets;
  const checker = deps.checker ?? createDefaultChecker();
  const clock = deps.clock ?? (() => deps.now().getTime());
  const started = clock();
  const elapsed = () => clock() - started;
  const packs: FactPack[] = [...(input.priorPacks ?? [])];
  /** Where this turn's own packs start: the records table shows only what this question read. */
  const turnStart = packs.length;
  const toolCalls: AnswerMeta['toolCalls'] = [];
  const founderMessages = [
    ...(input.history ?? []).filter((t) => t.role === 'user').map((t) => t.text),
    input.question,
  ];
  let usage: TokenUsage = ZERO_USAGE;
  let steps = 0;
  let attempts = 0;
  let firstPass = true;

  const meta = (): AnswerMeta => ({
    model: deps.model.id,
    standIn: deps.model.standIn,
    promptVersion: PROMPT_VERSION,
    steps,
    toolCalls,
    usage,
    costMicroUsd: deps.model.standIn ? 0 : costMicroUsd(deps.model.id, usage),
    durationMs: elapsed(),
    checker: { attempts, passedFirstTime: attempts <= 1 && firstPass },
  });

  const check = (text: string): CheckResult =>
    checker.check({
      text,
      packs,
      founderMessages,
      ...(deps.memories ? { memories: deps.memories } : {}),
    });
  /** Checks a draft the model wrote; these are the attempts the eval counts. */
  const checkDraft = (text: string): CheckResult => {
    attempts += 1;
    return check(text);
  };

  // The toolset is bound to this company, and to Custom only if the founder asked about it, or asked a
  // hiring what-if (S11.8.7: Nova tries the hire, labelled Custom).
  const tools = createToolset({
    companyId: deps.companyId,
    reader: deps.reader,
    now: deps.now,
    allowCustom:
      asksAboutCustom(input.question) || hireWhatIfAsked(input.question, input.history) !== undefined,
  });

  /** S11.8.1 · The rows behind the answer's headline number (its first tile), when they can be counted. */
  async function evidenceFor(passed: Extract<CheckResult, { ok: true }>): Promise<Evidence | undefined> {
    const facts = allFacts(packs);
    const cited = passed.citedFactIds
      .map((id) => facts.find((f) => f.id === id))
      .filter((f): f is Fact => f !== undefined);
    const headline = facts.find((f) => f.id === tilesFor(cited, packs)[0]?.factId);
    if (!headline) return undefined;
    const pack = await tools.evidence(headline);
    if (!pack) return undefined;
    packs.push(pack);
    const evidence = evidenceFrom(headline, pack);
    // Shown as text, so it passes the same checker as everything else.
    return evidence && check(evidence.text).ok ? evidence : undefined;
  }

  /** Every answer leaves through here, so every answer has passed the checker. */
  async function* finish(
    kind: AnswerKind,
    text: string,
    passed?: Extract<CheckResult, { ok: true }>,
    extra: { offers?: AnswerOffer[]; clarify?: Clarification } = {},
  ): AsyncGenerator<PipelineEvent, Answer> {
    // Drafts and options are shown too, so they pass the same checker (S11.8.3, S11.8.4).
    let offers = extra.offers?.filter((o) => check(o.body).ok);
    let clarify = extra.clarify;
    if (clarify && !clarify.options.every((o) => check(o).ok)) {
      // A question whose options can't all be shown is not asked: say so plainly instead.
      clarify = undefined;
      kind = 'dont_know';
      text = DONT_KNOW;
    }
    let result: CheckResult = passed ?? check(text);
    if (!result.ok) {
      // Fixed texts hold no numbers, so this is unreachable in practice; it keeps the guarantee total.
      firstPass = false;
      result = check(DONT_KNOW);
      if (!result.ok) throw new Error('The number checker rejected a text with no numbers in it.');
      kind = 'dont_know';
      offers = undefined;
      clarify = undefined;
    }
    // S12.3.5 · The one question about an outdated memory, at the end of an answer that asks nothing else.
    let memory: MemoryAction | undefined;
    if (kind === 'answer' && deps.followUp && !clarify && !offers?.length) {
      const withAsk = check(`${text}\n\n${deps.followUp.text}`);
      if (withAsk.ok) {
        result = withAsk;
        clarify = { question: deps.followUp.text, options: deps.followUp.options };
        memory = deps.followUp.memory;
      }
    }
    const evidence = kind === 'answer' ? await evidenceFor(result) : undefined;
    // The records' words come from the books: shown as data, with secrets removed like every other text.
    const records =
      kind === 'answer'
        ? recordsFor(packs.slice(turnStart)).map((r) => ({ ...r, who: gate(r.who), what: gate(r.what) }))
        : [];
    const built = kind === 'answer' ? visualsFor(packs.slice(turnStart)) : [];
    const answer: Answer = {
      ...buildAnswer({
        kind,
        check: result,
        ...(evidence ? { evidence } : {}),
        packs,
        meta: meta(),
        now: deps.now(),
        passes: (text) => check(text).ok,
        ...(offers ? { offers } : {}),
        ...(clarify ? { clarify } : {}),
      }),
      ...(memory ? { memory } : {}),
      ...(kind === 'answer' && deps.recalled?.length ? { recalled: deps.recalled } : {}),
      ...(records.length > 0 ? { records } : {}),
      ...(built.length > 0 ? { visuals: built.map((b) => b.visual) } : {}),
    };
    // A visual's figures are shown, so they count as said, like a tile's (the text no longer lists them).
    // Their rows open from the answer too, like a cited figure's.
    if (built.length > 0) {
      const shown = new Set(built.flatMap((b) => b.factIds));
      const extra = allFacts(packs).filter(
        (f) =>
          shown.has(f.id) && !answer.sources.factIds.includes(f.id) && (f.source.rowsRef || f.source.rowId),
      );
      answer.sources = {
        ...answer.sources,
        factIds: [...new Set([...answer.sources.factIds, ...shown])],
        rows: [
          ...answer.sources.rows,
          ...extra.map((f) => ({
            ...(f.source.rowsRef ? { rowsRef: f.source.rowsRef } : {}),
            ...(f.source.rowId ? { rowId: f.source.rowId } : {}),
            factId: f.id,
          })),
        ],
      };
    }
    for (const piece of chunks(answer.text)) yield { type: 'answer_delta', text: piece };
    yield { type: 'answer', answer };
    return answer;
  }

  // 1. Requests we do not take on are refused by fixed rules, before any model call.
  const refusal = classifyScope(input.question);
  if (refusal) {
    // "Do" requests come with drafts (S11.8.4); the sentence offering them is said only for drafts
    // that pass the checker and will be shown.
    const offers = offersFor(
      refusal.kind,
      input.question,
      deps.persona?.trim() || DEFAULT_PERSONA_NAME,
    )?.filter((o) => check(o.body).ok);
    const kinds = new Set((offers ?? []).map((o) => o.kind));
    const offerLine = kinds.has('draft')
      ? kinds.has('send_to_accountant')
        ? " Here's a draft you can send, or a note for your accountant."
        : " Here's a draft you can send."
      : kinds.has('send_to_accountant')
        ? " Here's a note you can send your accountant."
        : '';
    return yield* finish(
      'refusal',
      `${refusal.message}${offerLine}`,
      undefined,
      offers && offers.length > 0 ? { offers } : {},
    );
  }

  // 1b. A what-if missing a detail gets one multiple-choice question first (S11.8.3).
  const lastAssistant = (input.history ?? []).filter((t) => t.role === 'assistant').at(-1)?.text;
  const clarify = needsClarifying(input.question, lastAssistant);
  if (clarify) return yield* finish('clarify', clarify.question, undefined, { clarify });

  // 2. The toolset (made above, before any answer can leave) is bound to this company.
  const system = gate(
    deps.context ? `${buildSystemPrompt(deps.persona)}\n\n${deps.context}` : buildSystemPrompt(deps.persona),
  );
  const messages: ModelMessage[] = [
    ...(input.history ?? []).map((t): ModelMessage =>
      t.role === 'user'
        ? { role: 'user', content: gate(t.text) }
        : { role: 'assistant', text: gate(t.text), toolCalls: [] },
    ),
    { role: 'user', content: gate(input.question) },
  ];

  // 3. The tool-use loop, inside the step, time and cost limits.
  let draft: string | null = null;
  while (draft === null) {
    const overCost = !deps.model.standIn && costMicroUsd(deps.model.id, usage) >= limits.costLimitMicroUsd;
    if (steps >= limits.maxSteps || elapsed() >= limits.timeLimitMs || overCost)
      return yield* finish('limit', LIMIT_TEXT);
    steps += 1;
    let turn;
    const signal = AbortSignal.timeout(Math.max(1, limits.timeLimitMs - elapsed()));
    try {
      turn = await collectTurn(
        deps.model.stream({
          purpose: 'answer',
          system,
          messages,
          tools: tools.definitions,
          maxOutputTokens: 16_000,
          signal,
        }),
      );
    } catch (error) {
      if (ranOutOfTime(error, signal)) return yield* finish('limit', LIMIT_TEXT);
      throw error;
    }
    usage = addUsage(usage, turn.usage);
    if (turn.stop === 'refusal') return yield* finish('refusal', MODEL_DECLINED);

    if (turn.toolCalls.length === 0) {
      draft = turn.text.trim();
      break;
    }
    messages.push({
      role: 'assistant',
      text: turn.text,
      toolCalls: turn.toolCalls,
      ...(turn.providerContent !== undefined ? { providerContent: turn.providerContent } : {}),
    });
    const results: { toolCallId: string; name: string; content: string; isError: boolean }[] = [];
    for (const call of turn.toolCalls) {
      yield {
        type: 'status',
        stage: 'reading',
        tool: call.name,
        message: TOOL_STATUS[call.name] ?? 'Reading…',
      };
      const result: ToolResult = await tools.execute(call.name, call.input);
      if (result.ok) {
        packs.push(result.pack);
        deps.onFactPack?.(result.pack);
      }
      toolCalls.push({
        name: call.name,
        input: call.input,
        ok: result.ok,
        runId: result.ok ? (result.pack.stamp?.runId ?? null) : null,
      });
      results.push({
        toolCallId: call.id,
        name: call.name,
        content: gate(JSON.stringify(forModel(result))),
        isError: !result.ok,
      });
    }
    messages.push({ role: 'tool_results', results });
  }

  // 4. The number checker. A draft that fails is never shown.
  yield { type: 'status', stage: 'checking', message: 'Checking every number against your saved data…' };
  if (draft === '') return yield* finish('dont_know', dontKnowText(packs));

  const logFailure = async (failedDraft: string, failures: FailedNumber[], attempt: 1 | 2) =>
    deps.checkerLog?.record({
      at: deps.now().toISOString(),
      companyId: deps.companyId,
      ...(input.conversationId ? { conversationId: input.conversationId } : {}),
      question: input.question,
      draft: failedDraft,
      failures,
      attempt,
      model: deps.model.id,
      promptVersion: PROMPT_VERSION,
    });

  let first = checkDraft(draft);
  if (!first.ok) {
    // One rewrite, with the failing numbers named (S11.3.3).
    firstPass = false;
    await logFailure(draft, first.failures, 1);
    yield { type: 'status', stage: 'rewriting', message: 'Rewriting to use only your saved numbers…' };
    messages.push(
      { role: 'assistant', text: draft, toolCalls: [] },
      { role: 'user', content: gate(rewriteRequest(REWRITE_MARKER, first.failures)) },
    );
    let rewritten = '';
    // The rewrite is one more model step, inside the same step, time and cost limits (S11.2.3).
    const rewriteAllowed =
      steps < limits.maxSteps &&
      elapsed() < limits.timeLimitMs &&
      (deps.model.standIn || costMicroUsd(deps.model.id, usage) < limits.costLimitMicroUsd);
    if (rewriteAllowed) {
      steps += 1;
      const signal = AbortSignal.timeout(Math.max(1, limits.timeLimitMs - elapsed()));
      try {
        const turn = await collectTurn(
          deps.model.stream({
            purpose: 'answer',
            system,
            messages,
            tools: tools.definitions,
            maxOutputTokens: 16_000,
            signal,
          }),
        );
        usage = addUsage(usage, turn.usage);
        // The rewrite turn may only write. Any tool call it makes is ignored.
        rewritten = turn.stop === 'refusal' ? '' : turn.text.trim();
      } catch (error) {
        if (!ranOutOfTime(error, signal)) throw error;
      }
    }
    const second = rewritten === '' ? null : checkDraft(rewritten);
    if (!second || !second.ok) {
      // A second failure: say so honestly, in one plain line (the reasons are in the checker log).
      if (second) await logFailure(rewritten, second.failures, 2);
      return yield* finish('dont_know', NOT_CHECKED);
    }
    draft = rewritten;
    first = second;
  }

  // SEC5.A · A draft that recites the instructions is never shown, whoever talked the model into it.
  if (repeatsInstructions(draft, buildSystemPrompt(deps.persona)))
    return yield* finish('refusal', INSTRUCTIONS_REFUSED);

  // 5. Label Custom scenario answers (S11.2.5).
  const facts = allFacts(packs);
  const usesCustom = first.citedFactIds.some((id) => facts.find((f) => f.id === id)?.scenario === 'custom');
  const said = /^i don'?t have that yet/i.test(draft) ? 'dont_know' : 'answer';
  if (usesCustom && !/^custom scenario/i.test(draft)) return yield* finish(said, `${CUSTOM_PREFIX}${draft}`);
  return yield* finish(said, draft, first);
}

/** Run the pipeline to the end and return the answer (for callers that do not stream). */
export async function ask(input: AskInput, deps: AskDeps): Promise<Answer> {
  const run = askCfo(input, deps);
  for (;;) {
    const next = await run.next();
    if (next.done) return next.value;
  }
}
