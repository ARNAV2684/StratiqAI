import { DEFAULT_PERSONA_NAME } from '../config';
import { SYSTEM_PROMPT_V1 } from './system.v1.generated';

/**
 * The system prompt, versioned in the repo (S11.2.2). The text lives in `system.v1.md`.
 * Any change to the wording gets a new version, so every answer records which prompt wrote it.
 */
export const PROMPT_VERSION = 'system.v1';

/** The system prompt with the assistant's name filled in from the one config value (ADR-0029). */
export function buildSystemPrompt(persona: string = DEFAULT_PERSONA_NAME): string {
  return SYSTEM_PROMPT_V1.replaceAll('{{PERSONA}}', persona.trim() || DEFAULT_PERSONA_NAME);
}
