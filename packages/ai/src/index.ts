/** AI CFO pipeline, tools, number checker, memory. */
export const AI_PACKAGE = '@stratiq/ai' as const;

export * from './config';
export * from './facts/types';
export * from './facts/catalogue';
export * from './facts/format';
export * from './run/types';
export * from './run/reader';
export {
  ENGINE_RULES,
  NOT_AVAILABLE_YET,
  decodeRowsRef,
  encodeRowsRef,
  engineRunReader,
} from './run/engine-reader';
export type { EngineRunReaderOptions } from './run/engine-reader';
export { NO_SAVED_WHAT_IFS } from './run/what-ifs';
export type { WhatIfReads } from './run/what-ifs';
export * from './tools/definitions';
export * from './tools/toolset';
export { STALE_AFTER_HOURS, whatsMissing } from './tools/missing';
export { ruleFacts, stampOf } from './tools/facts-from-run';

export * from './model/types';
export { AnthropicModelClient, createAnthropicModelClient } from './model/anthropic';
export type { AnthropicLike, AnthropicModelOptions } from './model/anthropic';
export { STAND_IN_MODEL_ID, StandInModel } from './model/standin';
export { PROMPT_VERSION, buildSystemPrompt } from './prompts';

export type {
  AcceptedNumber,
  AnswerChecker,
  CheckInput,
  CheckResult,
  CheckedText,
  CheckerFailureRecord,
  CheckerLog,
  FailedNumber,
  MemoryNumberSource,
  NumberKind,
  NumberProvenance,
} from './checker/contract';
export { InMemoryCheckerLog } from './checker/contract';
export { checkAnswer, createDefaultChecker, rewriteRequest } from './checker/check';

export * from './pipeline/answer';
export * from './pipeline/ask';
export * from './pipeline/scope';
export * from './limits/limits';
export * from './memory';
