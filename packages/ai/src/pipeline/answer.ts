import type { CheckedText, CheckResult } from '../checker/contract';
import type { TokenUsage } from '../config';
import type { Fact, FactPack, MissingItem, MissingKind } from '../facts/types';

/**
 * The answer format (S11.2.4): the answer, then its sources, "data as of", what's missing and the
 * confidence. The chat screen renders these parts; the text can only be `CheckedText`.
 */

export type AnswerKind = 'answer' | 'dont_know' | 'refusal' | 'limit';

export interface AnswerSources {
  /** The run or runs the facts came from. */
  runIds: string[];
  /** The facts whose numbers appear in the answer. */
  factIds: string[];
  /** Row references for the source chips: open the drill-down at these rows. */
  rows: { rowsRef?: string; rowId?: string; factId: string }[];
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
    },
    dataAsOf: standard?.dataAsOf ?? null,
    lastSyncedAt: standard?.lastSyncedAt ?? null,
    missing: missing.map((m) => ({ kind: m.kind, message: m.message, ...(m.fix ? { fix: m.fix } : {}) })),
    confidence: lower ? 'lower' : 'normal',
    meta,
  };
}
