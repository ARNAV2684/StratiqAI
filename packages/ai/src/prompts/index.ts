import { DEFAULT_PERSONA_NAME } from '../config';
import { SYSTEM_PROMPT_V6 } from './system.v6.generated';

/**
 * The system prompt, versioned in the repo (S11.2.2). The text lives in `system.v6.md`; earlier
 * versions stay beside it so every saved answer's `promptVersion` can still be read.
 * Any change to the wording gets a new version.
 *
 * v2 (30 Nov 2026, S11 Wave 1): "not available yet" said plainly; one multiple-choice question when a
 * what-if is unclear (S11.8.3); "do" requests offered as a draft (S11.8.4); never repeat secrets
 * (S11.7.2). The name is Nova (ADR-0037).
 * v3 (4 Dec 2026, polish, Anshuman's review item 4): the two runways are named "runway if trends
 * continue" and "runway at today's burn".
 * v4 (4 Dec 2026, polish item 13, after the first run on real Claude): dates written in words ("November
 * 2027", never "2027-11"); the runway with the month cash runs out; growth questions and scenario comparisons
 * give the forecast's monthly growth rates; the side-by-side scenario view is no longer called unavailable.
 * v5 (5 Dec 2026, Arnav: "Write in its behavior that it is a very senior professional CFO"): Nova speaks as a
 * senior CFO in a one-to-one (what it means, why, what to do); two to four sentences, no Markdown; the figures
 * the screen draws as pictures (tiles, charts, bars, the scenarios table, records) aren't listed in the text.
 * v6 (24 Dec 2026, Anshuman's review of 23 Dec): the forecast runway is named "runway if past growth
 * continues"; cash that lasts the whole forecast is "24+ months", never "never runs out".
 */
export const PROMPT_VERSION = 'system.v6';

/** The system prompt with the assistant's name filled in from the one config value (ADR-0029). */
export function buildSystemPrompt(persona: string = DEFAULT_PERSONA_NAME): string {
  return SYSTEM_PROMPT_V6.replaceAll('{{PERSONA}}', persona.trim() || DEFAULT_PERSONA_NAME);
}
