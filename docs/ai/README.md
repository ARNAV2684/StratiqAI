# AI CFO

Prompts, tools, number-checker rules, the memory model and evaluation results.

Back to the [docs index](../README.md).

## Contents

- [Tools](tools.md): the eleven read-only tools, the shape of a fact, company scope and "what's missing".
- [Pipeline](pipeline.md): the steps from question to answer, the answer format, limits, the system prompt, the models and what is out of scope.
- [Wiring](wiring.md): what the database and app must add to make the library live.
- [Number checker](checker.md): what a number in an answer must be, the units, and the two ST5 rules.
- [Engine contract](engine-contract.md): the engine names and units the AI reads, and what S8 still has to add.
- [Safety](safety.md): data is data, no secrets in prompts, friendly refusals, and "do" requests as drafts.
- [What leaves our app for AI](../security/ai-data-flow.md): what Anthropic and ElevenLabs are sent, and what they never are (SEC5.B).
- [Question bank and the release bar](eval.md): the 50+ founder questions, how they are scored, and the bar for release.
- [Memory model](memory-model.md): the six kinds, one memory's fields, who sees and changes what, and the meaning fingerprints (S12).

**Status (30 Nov 2026, S11 Wave 1):** the package is back on `main`'s line (copied from `parked/s11-ai-cfo`, no rebase) and reads the engine's real read API. Nova's brain is built: the tools, the answer pipeline, the number checker, safety, the clarifying question, "do" requests as drafts, and the [question bank](eval.md). Wave 2 added the fuller answer, "how sure", the eval in CI and the [limits](wiring.md#4-limits-and-keeping-chats-s1152-s1153). and the [chat tables](wiring.md#5-chats-and-what-they-cost-s1151). Still to come, the chat screens and the checker log in admin (Wave 3), the scenario tools (Wave 4) and action items (Wave 5).
