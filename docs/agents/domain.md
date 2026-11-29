# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

**Layout: single-context, under this repo's own names.** The skills' default names are a root `GLOSSARY.md` and `docs/adr/`. This repo already had both under other names before the skills were set up, so read these instead:

| The skills say | In this repo                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GLOSSARY.md`  | [`docs/design/vocabulary.md`](../design/vocabulary.md), the founder vocabulary: one name, one meaning, everywhere |
| `docs/adr/`    | [`docs/decisions/`](../decisions/), one `ADR-NNNN-<slug>.md` file per decision                                    |

Never create a root `GLOSSARY.md`, a `GLOSSARY-MAP.md` or a `docs/adr/` folder. New terms go into `docs/design/vocabulary.md`. A new decision is the next `ADR-NNNN` file in `docs/decisions/`, numbered after the highest one there.

## Before exploring, read these

- **`docs/design/vocabulary.md`**: the glossary. Its definitions come from [`docs/reference/engine-rules-digest.md`](../reference/engine-rules-digest.md); if the two disagree, the digest wins.
- **`docs/decisions/`**: read the ADRs that touch the area you're about to work in.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term exactly as written in the "Our name" column of `docs/design/vocabulary.md`, capitals included. Don't drift to synonyms the vocabulary avoids.

If the concept you need isn't in the vocabulary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0014 (engine rules follow the questionnaire), but worth reopening because…_
