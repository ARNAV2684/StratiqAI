/** S12 · Nova's memory (docs/ai/memory-model.md). Chunk A: the fingerprint interface and its stand-in. */
export {
  FINGERPRINT_DIMS,
  STAND_IN_FINGERPRINT_MODEL,
  normalise,
  similarity,
  standInFingerprinter,
  standInWords,
} from './fingerprint';
export type { Fingerprinter } from './fingerprint';
/** S12 · The gte-small step: real fingerprints from the project's own `fingerprint` Edge Function (ADR-0025). */
export {
  FINGERPRINT_FUNCTION_PATH,
  GTE_SMALL_BATCH,
  GTE_SMALL_MODEL,
  GTE_SMALL_TIMEOUT_MS,
  gteSmallFingerprinter,
} from './gte-small';
export type { GteSmallOptions } from './gte-small';

/** S12.2.3, S12.2.5 · The founder's memory commands in chat (chunk B). */
export {
  CONFIRM_OPTIONS,
  MATCH_AT_LEAST,
  closestMemory,
  memoryKindFor,
  parseMemoryCommand,
  wordOverlap,
} from './commands';
export type { MemoryAction, MemoryCommand } from './commands';
export {
  COMMAND_BODY_MAX,
  COMMAND_QUOTE_MAX,
  MEMORY_COMMAND_MODEL,
  MEMORY_COMMAND_VERSION,
  REPLACE_AT_LEAST,
  runMemoryCommand,
} from './run-command';
/** S12.3.3–S12.3.5 · Finding memories before an answer, using them as background, and what's out of date (chunk C). */
export {
  FRESH_MAX,
  NO_RECALL,
  PREFERENCES_MAX,
  RECALL_FLOOR,
  RECALL_READ_MAX,
  RECALL_TOP,
  STORED_MATCH_LIMIT,
  isRecallable,
  kindsAsked,
  newestPerTopic,
  recallMemories,
  recalledRefs,
  recallWords,
  saveFreshFingerprints,
  sharedWords,
} from './recall';
export type {
  FreshFingerprint,
  Recall,
  RecallDeps,
  RecallMemory,
  RecallReads,
  Recalled,
  RecalledRef,
  StoredFingerprints,
} from './recall';
export { CONTEXT_STALE_DAYS, datesIn, freshnessOf, planDates } from './freshness';
export type { FreshnessInput, MemoryFreshness } from './freshness';
export {
  MEMORY_CONTEXT_VERSION,
  memoryContext,
  memoryNumberSources,
  oneSentence,
  outdatedFollowUp,
  toldMeLine,
} from './context';
export type { MemoryFollowUp } from './context';
export type {
  CommandMemory,
  MemoryCommandDeps,
  MemoryCommandInput,
  MemoryCommandReads,
  MemoryCommandWrites,
} from './run-command';
// S12.5.1 · A saved what-if's call against what happened since, as facts (chunk E).
export { TOO_EARLY, VERDICT, decisionOutcomeFacts, outcomeSentence, verdictOf } from './outcome';
export type { SavedCashCheck, SavedOutcome } from './outcome';
