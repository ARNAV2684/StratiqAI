import type { CheckedText, CheckResult } from '../checker/contract';
import type { TokenUsage } from '../config';
import type { Fact, FactPack, MissingItem, MissingKind } from '../facts/types';
import type { MemoryAction } from '../memory/commands';
import type { RecalledRef } from '../memory/recall';
import type { Clarification } from './clarify';
import type { AnswerOffer } from './drafts';
import type { AnswerVisual } from './visuals';
import { howSure, type HowSure } from './sure';
import {
  nextStepFor,
  stepsFor,
  suggestionsFor,
  tilesFor,
  type Evidence,
  type AnswerRecord,
  type MetricTile,
  type NextStep,
  type Suggestion,
} from './fuller';

/**
 * The answer format (S11.2.4): the answer, then its sources, "data as of", what's missing and the
 * confidence. The chat screen renders these parts; the text can only be `CheckedText`.
 */

/**
 * `clarify`: one multiple-choice question before answering a what-if that is missing a detail
 * (S11.8.3). `refusal` may carry offers: a draft or a note for the accountant (S11.8.4).
 */
export type AnswerKind = 'answer' | 'dont_know' | 'refusal' | 'limit' | 'clarify';

export interface AnswerSources {
  /** The run or runs the facts came from. */
  runIds: string[];
  /** The facts whose numbers appear in the answer. */
  factIds: string[];
  /** Row references for the source chips: open the drill-down at these rows. */
  rows: { rowsRef?: string; rowId?: string; factId: string }[];
  /** S12.3.4 · Memories a number in the answer was quoted from ("you told me"): ids only, never words. */
  memoryIds?: string[];
}

export interface AnswerMeta {
  model: string;
  /** True when the scripted stand-in wrote the answer (no API key). */
  standIn: boolean;
  promptVersion: string;
  steps: number;
  toolCalls: { name: string; input: unknown; ok: boolean; runId: string | null }[];
  usage: TokenUsage;
  costMicroUsd: number;
  durationMs: number;
  checker: { attempts: number; passedFirstTime: boolean };
}

export interface Answer {
  kind: AnswerKind;
  /** Text that has passed the number checker. Nothing else can be shown. */
  text: CheckedText;
  /** Set when any number in the answer comes from the Custom scenario. */
  label?: 'Custom scenario';
  sources: AnswerSources;
  dataAsOf: string | null;
  lastSyncedAt: string | null;
  missing: { kind: MissingKind; message: string; fix?: string }[];
  confidence: 'normal' | 'lower';
  /** The steps taken, in plain English, ending with the number check (S11.8.1). */
  steps: string[];
  /** The answer's figures as structured tiles, in the order it says them (S11.8.1). */
  tiles: MetricTile[];
  /**
   * The records the answer read, for the card's table (fix, 5 Dec 2026): only when this turn read records.
   * The text no longer lists them one by one.
   */
  records?: AnswerRecord[];
  /**
   * The answer's pictures (fix, 5 Dec 2026): a month-by-month chart, bars for what moved or makes up a
   * figure, the forecasts side by side, a hire against Base. Built from what this question read; every
   * figure a saved fact. Their facts count as said (`sources.factIds`), like a tile's.
   */
  visuals?: AnswerVisual[];
  /** "What you could do": at most two, each around a figure from the facts (S11.8.1, fixed rules). */
  suggestions: Suggestion[];
  /** One offered next step: a question that only reads (S11.8.1). */
  nextStep?: NextStep;
  /** "Checked against …": the rows behind the headline number (S11.8.1, S8.8.2). */
  evidence?: Evidence;
  /** "How sure" (S11.8.2): High, Medium or Low with the reasons; only for an answer that says numbers. */
  howSure?: HowSure;
  /** A refused "do" request's drafts: the founder sends them, Nova never does (S11.8.4). */
  offers?: AnswerOffer[];
  /** The clarifying question's options, when `kind` is `clarify` (S11.8.3). */
  clarify?: Clarification;
  /** S12.2.3 · A memory command's reply: what it did, or the memory its one question is about (an id, never words). */
  memory?: MemoryAction;
  /**
   * S12.3.4, S12.3.5 · The memories Nova was given as background, with how fresh each was: ids only, never words.
   * Chunk D's chips read them.
   */
  recalled?: RecalledRef[];
  meta: AnswerMeta;
}

export const CUSTOM_LABEL = 'Custom scenario' as const;
export const CUSTOM_PREFIX = 'Custom scenario, not your base forecast: ';

export function allFacts(packs: FactPack[]): Fact[] {
  const seen = new Map<string, Fact>();
  for (const p of packs) {
    for (const f of [...p.facts, ...p.rules, ...p.missing.flatMap((m) => m.facts)]) seen.set(f.id, f);
  }
  return [...seen.values()];
}

export function allMissing(packs: FactPack[]): MissingItem[] {
  const seen = new Map<string, MissingItem>();
  for (const p of packs) for (const m of p.missing) seen.set(`${m.kind}|${m.message}`, m);
  return [...seen.values()];
}

const LOWERS_CONFIDENCE: ReadonlySet<MissingKind> = new Set([
  'short_history',
  'stale_sync',
  'capped_growth',
  'no_run',
]);

/** Assemble the structured parts of an answer from a passing check and the conversation's packs. */
export function buildAnswer(input: {
  kind: AnswerKind;
  check: Extract<CheckResult, { ok: true }>;
  packs: FactPack[];
  meta: AnswerMeta;
  offers?: AnswerOffer[];
  clarify?: Clarification;
  evidence?: Evidence;
  now: Date;
  /**
   * Whether a text may be shown: the number checker on this conversation's facts. Every sentence of
   * the fuller answer (steps, suggestions, the next step's question, the reasons) passes it or is left
   * out. Tiles are data, not sentences: each value is a saved fact in the checker's own format.
   */
  passes: (text: string) => boolean;
}): Answer {
  const { kind, check, packs, meta } = input;
  const facts = allFacts(packs);
  const cited = check.citedFactIds
    .map((id) => facts.find((f) => f.id === id))
    .filter((f): f is Fact => f !== undefined);
  const missing = allMissing(packs);
  const stamps = packs.map((p) => p.stamp).filter((s) => s !== null);
  const standard = stamps.find((s) => s.runKind === 'standard') ?? stamps[0];
  const usesCustom = cited.some((f) => f.scenario === 'custom');
  const lower =
    cited.some((f) => f.confidence === 'lower') ||
    missing.some((m) => LOWERS_CONFIDENCE.has(m.kind)) ||
    (missing.some((m) => m.kind === 'lower_confidence_months') &&
      cited.some((f) => f.period.kind === 'forecast_month' && f.confidence === 'lower'));
  const dataAsOf = standard?.dataAsOf ?? null;
  const lastSyncedAt = standard?.lastSyncedAt ?? null;
  const { passes } = input;
  const found =
    kind === 'answer' ? howSure({ cited, missing, dataAsOf, lastSyncedAt, now: input.now }) : null;
  // The reasons hold no numbers, so they always pass; a level is never shown without its reason.
  const reasons = found?.reasons.filter(passes) ?? [];
  const sure = found && reasons.length > 0 ? { ...found, reasons } : null;
  const nextStep = kind === 'answer' ? nextStepFor(cited, packs) : null;
  return {
    kind,
    text: check.text,
    ...(usesCustom ? { label: CUSTOM_LABEL } : {}),
    sources: {
      runIds: [...new Set(cited.map((f) => f.source.runId))],
      factIds: cited.map((f) => f.id),
      rows: cited
        .filter((f) => f.source.rowsRef || f.source.rowId)
        .map((f) => ({
          ...(f.source.rowsRef ? { rowsRef: f.source.rowsRef } : {}),
          ...(f.source.rowId ? { rowId: f.source.rowId } : {}),
          factId: f.id,
        })),
      ...(check.memoryIds.length > 0 ? { memoryIds: check.memoryIds } : {}),
    },
    dataAsOf,
    lastSyncedAt,
    missing: missing.map((m) => ({ kind: m.kind, message: m.message, ...(m.fix ? { fix: m.fix } : {}) })),
    confidence: lower ? 'lower' : 'normal',
    steps: stepsFor(meta.toolCalls, meta.checker).filter(passes),
    tiles: kind === 'answer' ? tilesFor(cited, packs) : [],
    suggestions: kind === 'answer' ? suggestionsFor(cited, packs).filter((x) => passes(x.text)) : [],
    ...(nextStep && passes(nextStep.question) ? { nextStep } : {}),
    ...(input.evidence ? { evidence: input.evidence } : {}),
    ...(sure ? { howSure: sure } : {}),
    ...(input.offers && input.offers.length > 0 ? { offers: input.offers } : {}),
    ...(input.clarify ? { clarify: input.clarify } : {}),
    meta,
  };
}
