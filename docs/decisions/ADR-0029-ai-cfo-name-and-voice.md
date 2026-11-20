# ADR-0029 · AI CFO name and voice

- **Plan ID:** DEC-15
- **Status:** Open: the persona, the mascot and voice. The name is decided: Nova ([ADR-0037](ADR-0037-the-ai-cfo-is-called-nova.md), 20 Nov 2026)
- **Arnav, 19 Nov 2026 (stabilization ST2):** keep "AI CFO" as a placeholder; the name is decided later, in his vision session or with the owner.
- **Arnav, 20 Nov 2026 (the frontend reset):** "The AI CFO is called Nova (L17; closes the name half of DEC-15)." The screens switch in S2 (ADR-0037).
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** The name: decided 20 Nov 2026 (ADR-0037). The persona, the mascot and voice: S2. Needs Arnav's call.

## Context

The assistant needs a name and a persona. The earlier frontend called it "Nova". The owner answered Nova in V1.5; Arnav keeps the AI CFO in V1. Voice (speaking and listening) is also on the table.

## Decision

**20 Nov 2026:** the name is Nova ([ADR-0037](ADR-0037-the-ai-cfo-is-called-nova.md)). The points below stand until the screens switch in S2.

- For now the product says "AI CFO".
- The name lives in one config value, so "Nova" or another name is a one-line change.
- Voice comes after V1.

## Why

- "AI CFO" says what it is and commits to nothing.
- The name is Arnav's call, so the build should not bake one in.
- Voice is on the "not in V1" list.

## Consequences

- Screens, emails and the system prompt (S11.2.2) read the name from the config value.
- No screen or prompt hard-codes "Nova".

## Follow-ups

- Arnav decides the persona, the mascot (Holo Tally in Gold in the YC demo) and whether Nova speaks in V1, in S2. Voice is on the plan's "not in V1" list today.
- Raise it with the owner ([owner-questions.md](owner-questions.md), question 8).
