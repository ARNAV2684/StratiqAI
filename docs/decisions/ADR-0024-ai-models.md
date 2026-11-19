# ADR-0024 · AI models: Claude Sonnet 5.5 for chat, Haiku 5.5 for background work

- **Plan ID:** DEC-10
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0 (also block S11.2.1)

## Context

The AI CFO answers founders in chat and also does background work. Tonight `ANTHROPIC_API_KEY` may be empty.

## Decision

- Chat uses Claude Sonnet 5.5 (`claude-sonnet-5-5`).
- Background work uses Claude Haiku 5.5 (`claude-haiku-5-5`).
- Both sit behind a model interface.
- While `ANTHROPIC_API_KEY` is empty, a scripted stand-in model is used.

## Why

- The plan picks Claude for strong tool use and writing.
- The model interface lets the tools, the number checker and the memory store be fully tested without the key.

## Consequences

- The pipeline lives in `packages/ai`.
- Tests and evals run on the stand-in; the live eval run is marked blocked until the key is filled in.
- Changing a model is a change behind the interface, not across the code.

## Follow-ups

- Company Anthropic API key (block S0.2.8).
