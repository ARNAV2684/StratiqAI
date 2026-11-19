/** AI CFO pipeline, tools, number checker, memory. */
export const AI_PACKAGE = '@stratiq/ai' as const;

export * from './facts/types';
export * from './facts/catalogue';
export * from './run/types';
export * from './run/reader';
export * from './tools/definitions';
export * from './tools/toolset';
export { STALE_AFTER_HOURS, whatsMissing } from './tools/missing';
export { ruleFacts, stampOf } from './tools/facts-from-run';
