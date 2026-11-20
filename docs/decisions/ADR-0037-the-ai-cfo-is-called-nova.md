# ADR-0037 · The AI CFO is called Nova

- **Plan ID:** L17 (the name half of DEC-15)
- **Status:** Accepted by Arnav, 20 Nov 2026 (the frontend reset)
- **Arnav, 20 Nov 2026** (master plan, "Frontend reset"): "**The AI CFO is called Nova** (L17; closes the name half of DEC-15)."
- **Arnav, 20 Nov 2026** (repo setup, asked when the screens switch to "Nova", with "In S2 (Recommended)" or "Now, in Step 1" as the choices): "In S2 (Recommended)".
- **Date:** 20 Nov 2026
- **Decide by / confirmed in:** Recorded in S0 (the walk's setup, S0.3.1). The screens switch in S2.

## Context

[ADR-0029](ADR-0029-ai-cfo-name-and-voice.md) (DEC-15) kept "AI CFO" as a placeholder name. The name lives in one config value, `AI_CFO_NAME` in `packages/ui/src/brand.ts`, so that a decision is a one-line change. The YC demo's assistant was already called Nova ([ADR-0035](ADR-0035-nova-is-the-base-of-the-app.md)).

## Decision

1. **The AI CFO is called Nova.**
2. **The screens, emails and website switch to "Nova" in S2,** where Arnav directs the frontend. Until then they still say "AI CFO", from the one config value.
3. **Still open, in [ADR-0029](ADR-0029-ai-cfo-name-and-voice.md):** the persona, the mascot (Holo Tally in Gold in the YC demo), and whether Nova speaks in V1.

## Why

- Nova is the name Arnav gave it, and the name of the frontend the app is built from.
- Switching in S2 keeps this setup to documents only, and puts the visible change where Arnav reviews every screen.

## Consequences

- ADR-0029 now covers only the persona, the mascot and voice.
- The rule stays: no screen, email or prompt hard-codes the name. They read it from `AI_CFO_NAME`.
- The switch touches the config value and every place that mentions the name or reads it: 18 files in `apps/app`, `apps/web`, `packages/ui`, `packages/email` and one browser test (`e2e/web-pages.spec.ts`), as of 20 Nov 2026. Some only read the config value; the rest hard-code "AI CFO" in website copy and need a wording check.
- These documents still use "AI CFO" as the name and change with the switch: [`../design/vocabulary.md`](../design/vocabulary.md), [`../design/principles.md`](../design/principles.md), [`../design/screens/ask.md`](../design/archive/2026-11-21/screens/ask.md), [`../website/message.md`](../website/message.md), [`../website/claims-audit.md`](../website/claims-audit.md).
- Owner question 8: tell the owner the name, and ask about voice ([owner-questions.md](owner-questions.md)).

## Follow-ups

- S2: set `AI_CFO_NAME` to "Nova", update the copy, the browser test and the documents above.
