# AI CFO

Prompts, tools, number-checker rules, the memory model and evaluation results.

Back to the [docs index](../README.md).

## Contents

- [Tools](tools.md): the nine read-only tools, the shape of a fact, company scope and "what's missing".
- [Pipeline](pipeline.md): the steps from question to answer, the answer format, limits, the system prompt, the models and what is out of scope.
- [Wiring](wiring.md): what the database and app must add to make the library live.
- [Number checker](checker.md): what a number in an answer must be, the units, and the two ST5 rules.
- [Engine contract](engine-contract.md): the engine names and units the AI reads, and what S8 still has to add.

**Status (19 Nov 2026, stabilization ST5):** this package was built ahead of plan order. It is fixed and waits on the branch `parked/s11-ai-cfo`, stacked on `parked/s8-engine-core`, until S11 merges it. Arnav's sprint order is S8, S9, S10, S6, S7, S11.
