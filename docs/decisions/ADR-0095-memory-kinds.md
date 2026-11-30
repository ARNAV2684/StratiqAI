# ADR-0095 · What Nova remembers: six kinds of memory

- **Plan ID:** S12.1.1 (no DEC number)
- **Status:** Proposed. The six kinds were chosen by Arnav on 30 Nov 2026 ("The six in the plan (Recommended)"). The details below (what each kind holds, where it comes from, when it goes out of date) wait for his review.
- **Date:** 30 Nov 2026
- **Decide by / confirmed in:** S12 (Wave 1 planning; built in Wave 4, chunks A–E)

## Context

S12 makes Nova remember what a founder tells it, show exactly what it remembers, and let the founder fix or forget any of it. Before the `memories` table (S12.1.2), the capture job (S12.2.1) or the Memory page (S12.4) can be built, we need a fixed list of the kinds of memory, and the same rules for every kind: where it comes from, when it is used, and when it goes out of date.

Three rules for the AI CFO already apply ([S12's page](../plan/sprints/S12-memory-that-compounds-the-hero.md)):

1. Numbers only from saved runs ([ADR-0090](ADR-0090-ai-facts-and-tools.md)).
2. Memory adds context, never numbers.
3. Nova says what it doesn't know.

Nova's YC demo had a "What I know about us" list with Goal, Preference, Pattern, Context and Team. On 30 Nov Arnav was asked which kinds to keep, with three options: the six in the plan, a shorter four, or the six plus patterns found in the books. He chose the six. Patterns ("this customer always pays 30 days late") are left out because they are really numbers, and numbers come from the engine.

S10 owns the what-if choices and the decisions history ([`docs/engine/assumptions.md`](../engine/assumptions.md), S10.4.3): `assumption_sets` (versioned what-if inputs) and `decision_events` (saves with a reason, dismissals, bank-account confirmations). Memory reads those. It never writes to them and never feeds the engine.

## Decision

### The six kinds

| Kind (stored as)                        | What it holds                                                          | Examples                                                                                                             | Where it comes from                                                                                                                                                                    | When it goes out of date                                                                                                                                               |
| --------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Decision** (`decision`)               | Something the company decided, with the reason                         | "We raised prices 10% on 1 Oct because churn was low"; "Saved a what-if: two engineers in March, if the seed closes" | **On its own** from the decisions history (`decision_events`, S12.2.4): no question asked, since the founder already saved it with a reason. Or said in a chat, then proposed and kept | Never: it is history. A later decision can reverse it; both stay, linked                                                                                               |
| **Assumption** (`assumption`)           | Something the founder believes will hold, which shapes plans           | "Churn stays under 3%"; "A new engineer costs about $12k a month"; "The seed closes in March"                        | Said in a chat, proposed and kept, or "remember that…". A saved what-if's inputs are not copied here: the decision memory links to its `assumption_sets` version                       | **Versioned:** a changed belief makes a new version; the old one keeps an end date and is no longer used. Nova asks once when a new statement contradicts it (S12.2.5) |
| **Plan or goal** (`plan`)               | Something intended, usually with a date or a target                    | "Hire two engineers in Q1"; "Raise in March"; "Reach $50k MRR by June"                                               | Said in a chat, proposed and kept, or "remember that…"                                                                                                                                 | **When its date passes:** Nova asks whether it happened, or marks it outdated (S12.3.5). If it happened, it can become a decision                                      |
| **Background** (`context`)              | Facts about the business that aren't in the books, people included     | "We sell annual plans to universities"; "Our accountant closes the books by the 3rd"; "Fieldstone led our seed"      | Said in a chat, proposed and kept, or "remember that…"                                                                                                                                 | No set end date. A newer statement replaces it. One not confirmed for 12 months shows as "may be out of date" on the Memory page (proposed)                            |
| **How you like answers** (`preference`) | How the founder wants Nova to answer and work                          | "Short answers"; "Always show the maths"; "Talk in months of runway, not dollars"                                    | Said in a chat ("from now on…"), proposed and kept, or set on the Memory page                                                                                                          | Never on its own; a newer one replaces it. Preferences are used in **every** answer, not looked up by topic                                                            |
| **Chat summary** (`summary`)            | A few lines on what a past conversation covered and what was left open | "Talked about hiring two engineers vs a contractor; left open: wait for the January close"                           | **On its own** at the end of a conversation (the capture job, S12.2.1)                                                                                                                 | Never; it is history. Older summaries rank lower in recall. They can be forgotten like any memory                                                                      |

### Rules for every kind

- **One company only.** A memory belongs to one company. Only its members see it; StratiqAI staff can't by default (S12.1.3).
- **Every memory says where it came from:** the exact sentence and its message, or the event (decisions history, Memory page edit). That is what the page and the chips show ("You told me", "Nova found", "You confirmed", S12.8.1).
- **Who wrote it:** the member who said or confirmed it; Nova (proposed); or the system (from the decisions history, or a chat summary).
- **Status:** proposed → confirmed or edited → forgotten.
  - **Proposed** memories are never used in an answer. They become usable only when the founder keeps or edits them.
  - Decisions from the decisions history and chat summaries skip "proposed": they are made from things the founder already did.
  - **Forgotten means gone for good:** the text and structured fields are deleted. Only a note with no content stays (which kind, when, who forgot it), so the audit log can show that something was forgotten. A forgotten memory never comes back in recall (S12.7.1).
- **Numbers in a memory.** A memory may keep a date or an amount **the founder stated** ("hire two engineers at about $12k a month"). Nova may repeat it only labelled "you told me", and the number checker allows it only with that label (S12.3.4). A stated amount never replaces a number from a saved run. When they disagree, the saved run is used, and Nova points out the gap.
- **Chat summaries carry no numbers.** Numbers in a past answer came from a run that is now older. A summary keeps the topic and what was left open; the answer to "what was my runway then?" comes from that saved run, not from the summary.
- **The newer statement wins** within the same kind and topic, and Nova asks once to confirm (S12.2.5). The older memory keeps an end date; nothing is silently overwritten.
- **Never a memory:**
  - numbers from the books (cash, MRR, burn, runway: they come from saved runs);
  - patterns found in the books (Arnav, 30 Nov);
  - passwords, keys, bank or card numbers, or personal details beyond a name and role (the capture job skips them);
  - anything about another company.

### Fields every memory has (the shape S12.1.2 builds)

Kind; text; structured fields (the dates and amounts the founder stated); source (message id and the exact sentence, or event id); status; valid from and to; confidence (only for Nova's proposals: how sure the capture is); author; the company; created, confirmed and edited times. Decisions also link to their `decision_events` entry and, for a saved what-if, its `assumption_sets` version.

## Why

- Six kinds cover what a good CFO remembers: what was decided, what is believed, what is planned, what the business is like, how the founder likes to work, and what was already discussed.
- Fixing the kinds now lets the table, the capture job, the Memory page and the tests be built against one list.
- Keeping numbers out of memory, except stated ones labelled "you told me", keeps rule 1 literal: every figure Nova shows still traces to a saved run or to the founder's own words.
- Proposed memories are never used until the founder keeps them, so Nova can't act on something it misheard.
- Forget means delete. "Forgotten but kept" would break the founder's trust, and the privacy note (S12.7.3).

## Consequences

- S12.1.2's `memories.kind` takes exactly these six values. Adding a kind is a new ADR.
- The capture job (S12.2.1) proposes only these kinds and skips everything under "Never a memory". Its tests include those cases.
- Recall (S12.3.3) always loads the founder's preferences, then looks up the other kinds by filters and meaning.
- The Memory page (S12.4.1) lists memories by these six kinds, with the names above in plain words. Arnav directs its look.
- `docs/ai/memory-model.md` (the second half of S12.1.1's done-when) is written in Wave 4 chunk A, when S12 owns its memory code. `docs/ai` is S11's folder in Wave 1.
- S10 owns `assumption_sets` and `decision_events`. S12 reads them through S10's read API (S10.4.2) and never writes to them.

## Follow-ups

- Arnav reviews the details: the "Where it comes from" and "When it goes out of date" columns, and the 12-month "may be out of date" mark for background.
- "Pause memory" (S12.4.2) is defined when chunk D is briefed.
- The embeddings choice (DEC-11, [ADR-0025](ADR-0025-embeddings.md)) is made in the S12 spike (S12.3.1).
