# Nova's memory: the model

Back to the [AI CFO index](README.md).

S12.1.1 (this page, with [ADR-0095](../decisions/ADR-0095-memory-kinds.md)), S12.1.2, S12.1.3 and S12.3.2. Built in S12 chunk A (Wave 4, 3 Dec 2026). Memory adds context, never numbers: every figure Nova shows still comes from a saved run, or is a number the founder stated, labelled "you told me".

## In one picture

```
founder's chat ─┐                       ┌─► "What I remember" page (chunk D)
decision saved ─┼─► memories (one row) ─┤
Memory page ────┘   kind · words ·      └─► recall before an answer (chunk C)
                    source · status ·         filters + meaning search, top few
                    fingerprint (384)
```

## The six kinds

Exactly ADR-0095's six, stored in `memories.kind`: `decision`, `assumption`, `plan`, `context`, `preference`, `summary`. Chat summaries are a kind of memory, so one table and one index serve both (S12.3.2's "memories and conversation summaries").

## One memory (the `memories` table)

| Field                                                                     | What it holds                                                                                                                                                                     |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `company_id`                                                              | The one company it belongs to                                                                                                                                                     |
| `kind`                                                                    | One of the six                                                                                                                                                                    |
| `status`                                                                  | `proposed` → `confirmed` or `edited` → `forgotten`                                                                                                                                |
| `body`                                                                    | The memory in plain words ("Hire two engineers in Q1")                                                                                                                            |
| `topic`                                                                   | A short key that groups statements about the same thing ("seed round"), so a newer statement can replace an older one (S12.2.5)                                                   |
| `stated`                                                                  | The dates and amounts **the founder stated**, each with a label: `{ "dates": [{ "label", "on" }], "amounts": [{ "label", "cents", "currency" }] }`. Never a number from the books |
| `source_kind`                                                             | `chat` (a message), `decision` (the decisions history), `memory_page` (typed on the page) or `chat_summary` (the end of a chat)                                                   |
| `source_message_id`, `source_conversation_id`                             | The message and chat it came from                                                                                                                                                 |
| `source_quote`                                                            | The exact sentence it came from: what the page and the chips show                                                                                                                 |
| `source_event_id`                                                         | The `decision_events` entry, for a decision                                                                                                                                       |
| `author_kind`, `author_user_id`                                           | `member` (said or confirmed it), `nova` (proposed it) or `system` (from the decisions history, or a chat summary)                                                                 |
| `chat_user_id`                                                            | The person whose chat a proposal came from: the only one who sees it before it's kept                                                                                             |
| `confidence`                                                              | Nova's proposals only: how sure the capture is, 0–1                                                                                                                               |
| `valid_from`, `valid_to`                                                  | When it holds. A replaced memory keeps its end date; a plan's date passing is chunk C's staleness check                                                                           |
| `replaced_by_id`                                                          | The newer memory that replaced this one ("the newer statement wins"); both stay, linked                                                                                           |
| `fingerprint`                                                             | Its meaning fingerprint, `vector(384)`, made by gte-small ([ADR-0025](../decisions/ADR-0025-embeddings.md)). Empty until made                                                     |
| `created_at`, `confirmed_at`, `edited_at`, `forgotten_at`, `forgotten_by` | When each step happened, and who forgot it                                                                                                                                        |

### Rules the database enforces

- **Proposed memories are never used.** Recall reads only `confirmed` and `edited` rows (chunk C), and the index covers only those.
- **Forgotten means gone.** A forgotten row keeps no words: `body`, `topic`, `stated`, `source_quote` and `fingerprint` are emptied, and a check refuses a forgotten row that still holds any of them. What stays is the kind, the dates of each step, and who forgot it, so the audit log can show that something was forgotten.
- **Decisions and chat summaries skip "proposed":** they come from things the founder already did (ADR-0095).
- **Numbers only as stated.** `stated` holds the founder's own figures. The number checker allows one only labelled "you told me" (S12.3.4, chunk C).
- **Summaries carry no amounts:** a check refuses a `summary` with amounts in `stated`.

## Who sees and changes what (S12.1.3)

Arnav's choices, 3 Dec 2026, multiple choice (all four recommended options):

| Who                  |  Sees kept memories   |         Sees a suggestion (`proposed`)          | Keeps, edits, forgets |
| -------------------- | :-------------------: | :---------------------------------------------: | :-------------------: |
| Owner, admin, member |           ✓           |            only from their own chat             |           ✓           |
| Viewer               |           ✓           | none: Nova suggests only to people who can keep |                       |
| Another company      |                       |                                                 |                       |
| StratiqAI staff      | only with break-glass |                      never                      |                       |

- "Everyone who sees the numbers", "Everyone except viewers", "Only the person who chatted", "Only with break-glass".
- Reads go through the signed-in person's client, so the table's policies decide what comes back. Writes take the server's own key, naming the person in `x-sq-actor`; triggers check that person's role, as the chat tables do ([wiring](wiring.md#5-chats-and-what-they-cost-s1151)). Nova's suggestions and the system's memories name no one.
- **Only its person keeps or turns down a suggestion.** Turning one down deletes it (it was never a memory); a kept memory is forgotten instead, so the audit log can show it.
- **A kept memory is never sent back** to "suggested", and its company, kind, source and author never change.
- **The audit log** records each memory added, kept, edited, replaced, forgotten or turned down: which fields changed and the status before and after, never the words. A fingerprint being filled in is not an event.

## The code

- **Database:** `supabase/migrations/…_memories.sql` (the table, its rules, its policy, the `match_memories` search) and its tests, `supabase/tests/database/0022_memories.test.sql`.
- **Reads and writes:** `@stratiq/db`'s `memories` module: `memoryWrites` (`remember`, `propose`, `fromDecision`, `summarise`, `keep`, `edit`, `forget`, `turnDown`, `replace`, `end`, `setFingerprint`), `rememberDecision` and `memoryReads` (`list`, `byIds`, `closest`). Stated figures that aren't clean (a date that doesn't exist, an amount not in whole cents or not in USD) are refused whole: a wrong "you told me" is worse than none.
- **Fingerprints:** `@stratiq/ai`'s `memory` folder: the `Fingerprinter` interface and `standInFingerprinter`.

## How memories arrive (chunk B)

- **A saved decision (S12.2.4)** becomes a memory on its own, with no question: the what-if save door calls `rememberDecision` after the save succeeds. Its words are the founder's reason as written; its topic names what changed ("Changed hires and revenue growth"). `stated` stays empty, so a figure in the reason is never stored as a fact. A memory that fails never fails the save.
- **"Remember that…", "forget that…", "… is no longer true" (S12.2.3)** are read only in their clear form at the start of a message. A message ending in "?" is never a command. They're answered without a model (cost 0) by `runMemoryCommand`:
  - remembering saves the memory as the person, with the sentence it came from. The reply says what it saved (Arnav: "Say what it saved");
  - forgetting, or saying something is no longer true, shows the closest kept memory and asks once (Arnav: "Show it, ask once"). Only a yes, in the same chat and right after the question, acts. The memory is read again first. "No longer true" ends it from today and keeps it in the history; "forget" empties it;
  - every write acts for the person (`x-sq-actor`), so the role lock applies and viewers are refused.
- **The newer statement wins (S12.2.5).** A new memory sharing at least `REPLACE_AT_LEAST` (60%) of its words with a kept memory of the same kind is saved, then Nova asks once whether it replaces the old one. A yes replaces it; a no forgets the new one. On the free stand-in this word overlap is all "contradicts" means. A model's check would be a paid call, and waits for Arnav's yes.
- **Finding the memory meant:** shared words, with small words like "the" and "we" left out. "Forget that…" needs at least `MATCH_AT_LEAST` (half) of the sentence's words. Real meaning fingerprints take over once the gte-small function is deployed.
- **The number checker isn't widened.** A command's reply is fixed sentences (no digit) around one exact quote, checked with that quote as its only source. An ordinary answer still can't take a number from a memory: "you told me" is chunk C's.

## Suggestions after a chat (S12.2.1)

- **When:** after each answered question in a real company's chat, the chat store sends `memory/question.answered` with three ids (company, chat, question) and nothing else. The practice company, the practice tour and a memory command's own reply send nothing. A failed send never fails the answer.
- **The job:** `memory-capture` (`packages/jobs/src/memory`), one question at a time per chat. It reads the question from the database (a hidden chat, or a message that isn't the founder's, is skipped), picks at most `CAPTURE_MAX` (3) of the founder's own sentences that sound lasting ("we plan to…", "we always…", "I prefer…"; 20–300 characters, never a request or a question), and proposes each with the sentence it came from.
- **Never twice:** a sentence sharing at least `ALREADY_KNOWN_AT` (60%) of its words with a kept memory or an open suggestion is left out. Each question is read once, so a turned-down suggestion doesn't come back.
- **Who it acts for:** each suggestion is written by a server client naming the chat's owner (`x-sq-actor`), whose id the job reads from the chat row, never from the event. The database still checks the owner may keep memories; when they can't (a viewer), the job stops with `not_allowed`.
- **Ids only:** the event, the step's output and the logs carry ids and counts, never a sentence.
- **Free stand-in only.** The capture is word rules (`stand-in-capture-v1`), no model and no cost. A model (Haiku) would be a paid call and waits for Arnav's yes. The job keeps its own copies of Nova's kind guess and word overlap so jobs needs no new dependency; a contract test in the app holds them to Nova's.

## Meaning fingerprints

- **The helper:** gte-small, run inside Supabase's own functions ([ADR-0025](../decisions/ADR-0025-embeddings.md)). Fingerprints have length 384 and are normalised, so closeness is cosine similarity.
- **The interface:** `packages/ai/src/memory`'s `Fingerprinter` (`fingerprint(texts) → number[][]`, with its model name and length). Memory code depends on it, never on a provider.
- **In tests and CI:** a stand-in fingerprinter that needs no model or network. It hashes the words of a text into 384 slots and normalises them, so the same words always give the same fingerprint. It finds matching words, not meaning: recall _quality_ is measured by the notebook test, not by CI.
- **The real one:** a small Supabase Edge Function running gte-small. It is written and deployed in chunk B or C, whichever first needs real fingerprints. Its deploy is a cloud change on Arnav's own yes.
- **Swapping the helper** means fingerprinting every stored memory again; a change of length means a new column and index.

## Who reads it

| Chunk | Reads or writes                                                                                                       |
| ----- | --------------------------------------------------------------------------------------------------------------------- |
| B     | Proposals after a chat; "remember / forget that…"; decisions arrive on their own; newer statements replace older ones |
| C     | Recall before an answer; "you told me" in the checker; outdated plans                                                 |
| D     | The "What I remember" page, edit and forget, the chips                                                                |
| E     | Prediction vs outcome; the month 1 vs month 6 eval                                                                    |
