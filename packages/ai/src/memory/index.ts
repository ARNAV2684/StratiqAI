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
export type {
  CommandMemory,
  MemoryCommandDeps,
  MemoryCommandInput,
  MemoryCommandReads,
  MemoryCommandWrites,
} from './run-command';
