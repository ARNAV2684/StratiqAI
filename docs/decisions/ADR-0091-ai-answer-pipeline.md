# ADR-0091 · AI CFO answer pipeline: check, then stream

- **Plan ID:** S11.2 (builds on DEC-10, ADR-0024)
- **Status:** Provisional: decided autonomously 19–20 Nov; Arnav to confirm.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S11

## Context

The plan asks for streaming replies and also for every shown answer to have passed the number checker. Streaming the model's words as they are written would show numbers before they are checked. The plan also asks for limits per question and a clear refusal for out-of-scope requests, and tonight there is no API key.

## Decision

- **Check, then stream.** The model's draft is never shown. While tools run, the founder sees status events. The answer is streamed only after it has passed the checker. The types enforce it: an answer holds `CheckedText`, which only a passing check can produce.
- **Out-of-scope requests are refused by fixed rules before any model call** (tax filing, legal advice, moving money, changing records, investment advice, another company's data, revealing the instructions). The system prompt carries the same rules as a second net.
- **The Custom gate is in the tools,** switched on only when the question is about the Custom scenario.
- **Limits per question:** 6 model turns, 45 seconds, $0.15.
- **The Anthropic adapter uses the official SDK** (`@anthropic-ai/sdk`), loaded only when a key is present. Answers use medium effort; tool choice stays on auto; server-side refusal fallback is on.
- **The stand-in model is rule-based** and writes only from returned facts. It is labelled in every answer's metadata.
- **The prompt is a versioned file** (`system.v1.md`); every answer records the version.

## Why

- A wrong number shown for half a second is still a wrong number shown. A short wait is the cheaper cost.
- Fixed-rule refusals cost nothing, cannot be argued with, and are the same every time.
- The SDK tracks the API's changes (thinking blocks, refusals, fallbacks) so we do not have to.

## Consequences

- The first word of an answer appears after the tools and the checker have run. The status events fill the wait.
- The pipeline never calculates a cost for a customer; it only prices its own token use.
- The beta refusal fallback is one option (`refusalFallback`) and can be switched off.

## Follow-ups

- Tune the limits and the effort level once the live eval can run (needs `ANTHROPIC_API_KEY`).
- Consider streaming sentence by sentence, checking each sentence, if the wait feels long in the first-look test.
