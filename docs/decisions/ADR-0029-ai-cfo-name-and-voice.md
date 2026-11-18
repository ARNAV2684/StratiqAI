# ADR-0029 · AI CFO name and voice

- **Plan ID:** DEC-15
- **Status:** Provisional: decided autonomously 19–20 Nov; Arnav to confirm.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S2 (block S2.1.3). Needs Arnav's call.

## Context

The assistant needs a name and a persona. The earlier frontend called it "Nova". The owner answered Nova in V1.5; Arnav keeps the AI CFO in V1. Voice (speaking and listening) is also on the table.

## Decision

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

- Arnav decides the name and persona in S2.
- Raise it with the owner ([owner-questions.md](owner-questions.md), question 8).
