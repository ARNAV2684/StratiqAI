import { DEFAULT_PERSONA_NAME } from '../config';
import { SYSTEM_PROMPT_V2 } from './system.v2.generated';

/**
 * The system prompt, versioned in the repo (S11.2.2). The text lives in `system.v2.md`; earlier
 * versions stay beside it so every saved answer's `promptVersion` can still be read.
 * Any change to the wording gets a new version.
 *
 * v2 (30 Nov 2026, S11 Wave 1): "not available yet" said plainly; one multiple-choice question when a
 * what-if is unclear (S11.8.3); "do" requests offered as a draft (S11.8.4); never repeat secrets
 * (S11.7.2). The name is Nova (ADR-0037).
 */
export const PROMPT_VERSION = 'system.v2';

/** The system prompt with the assistant's name filled in from the one config value (ADR-0029). */
export function buildSystemPrompt(persona: string = DEFAULT_PERSONA_NAME): string {
  return SYSTEM_PROMPT_V2.replaceAll('{{PERSONA}}', persona.trim() || DEFAULT_PERSONA_NAME);
}
