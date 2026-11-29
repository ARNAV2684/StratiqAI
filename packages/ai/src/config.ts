/**
 * One place for the AI CFO's name, models, prices and limits.
 */

/** The assistant's name: Nova (Arnav, 20 Nov 2026, L17; ADR-0037, after DEC-15 and ADR-0029). Changing it here, or passing `persona`, renames it everywhere. */
export const DEFAULT_PERSONA_NAME = 'Nova';

/** Models (DEC-10, ADR-0024). Sonnet answers founders; Haiku does background work. */
export const MODELS = {
  answer: 'claude-sonnet-5-5',
  background: 'claude-haiku-5-5',
} as const;
export type ModelId = (typeof MODELS)[keyof typeof MODELS];

/**
 * List prices in US dollars per million tokens, which is the same number as micro-dollars per token.
 * Checked against Anthropic's price list on 19 Nov 2026 (again in stabilization ST5). Haiku 5.5's
 * price is for prompts up to 100K tokens; above that it is $0.50 / $2.50 per million, which the AI CFO's
 * short background prompts never reach. This is the cost of running the AI, not a
 * customer's financial number, so it is the one place the package multiplies money.
 */
export const PRICES_MICRO_USD_PER_TOKEN: Record<
  ModelId,
  { input: number; output: number; cacheRead: number; cacheWrite: number }
> = {
  // A cache write (the default 5-minute cache) is 1.25 times the input price (checked 30 Nov 2026).
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}

export const ZERO_USAGE: TokenUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: (a.cacheReadTokens ?? 0) + (b.cacheReadTokens ?? 0),
    cacheWriteTokens: (a.cacheWriteTokens ?? 0) + (b.cacheWriteTokens ?? 0),
  };
}

/** What a model call cost, in whole micro-dollars (rounded up). The stand-in model costs nothing. */
export function costMicroUsd(model: string, usage: TokenUsage): number {
  const price = PRICES_MICRO_USD_PER_TOKEN[model as ModelId];
  if (!price) return 0;
  return Math.ceil(
    usage.inputTokens * price.input +
      usage.outputTokens * price.output +
      (usage.cacheReadTokens ?? 0) * price.cacheRead +
      (usage.cacheWriteTokens ?? 0) * price.cacheWrite,
  );
}

/** Limits for one question (S11.2.3). */
export interface QuestionLimits {
  /** Model turns, including the one that writes the answer. */
  maxSteps: number;
  timeLimitMs: number;
  costLimitMicroUsd: number;
}

export const DEFAULT_QUESTION_LIMITS: QuestionLimits = {
  maxSteps: 6,
  timeLimitMs: 45_000,
  costLimitMicroUsd: 150_000,
};
