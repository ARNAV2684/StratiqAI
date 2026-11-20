# S3 — Ask Nova

**Objective:** "Can we afford to hire two engineers?" gets a CFO-grade answer: a verdict, the numbers, a picture, and what to do next.

## Scope
- Command bar (⌘K / Ctrl+K) with suggested questions
- Nova console drawer: the conversation, the core on top, streamed text and rich answer cards
- `askNova(q)` intent engine, computed from `src/engine`. Intents:
  - hiring (n roles)
  - runway
  - are we okay
  - biggest cost
  - cut costs
  - fundraise timing
  - growth/churn
  - investor update
  - fallback
- Answer card:
  - a verdict chip (Yes / Yes, but / Not yet)
  - before → after numbers
  - a mini chart
  - Show the math
  - actions: Open in Decision Lab (pre-loaded), Save to Memory, Send to accountant
- Nova speaks the verdict line

## Acceptance checks
- [x] The hiring question → verdict, runway before/after, recommendation, and a pre-loaded Lab link
- [x] 8+ intents answered with real numbers, plus a helpful fallback
- [x] Save to Memory shows the entry on /memory

## Result
**Done.** 10 intents (hire, runway, default alive, status, spend, cut, raise, growth, explain-a-term, report) plus a fallback that refuses to guess. "Can we afford to hire two engineers?" → **Yes, but**: 14.2 → 11.2 months; hire one now and the second in Aug 2027; mini chart; math; Open in Decision Lab (pre-loaded `?hire=2`), Save to Memory, Send to accountant. Tested end to end in a headless browser with no console errors.
