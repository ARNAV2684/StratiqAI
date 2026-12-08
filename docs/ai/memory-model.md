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

## Finding and using memories (chunk C)

Before Nova answers a signed-in member of a real company, it finds the few memories that fit the question and gives them to the model as background. The practice tour, the practice company and memory commands never recall.

### Finding (S12.3.3, `packages/ai/src/memory/recall.ts`)

1. **Read:** the company's kept memories, as the signed-in person (the table's policy applies), with the company named in the query itself (one person can belong to several companies), newest first, at most **`RECALL_READ_MAX` = 500** (the store's `LIST_MAX`), so a big notebook can't slow every answer. The chat route builds the reads (`memoryRecallDeps` in `@stratiq/db/memories`); Nova's code only describes their shape (the import wall `ai-reads-saved-runs`, held by `recall.contract.test.ts`).
2. **Current only:** kept (`confirmed` or `edited`), with words, not replaced, and not ended on or before today ("no longer true" ends a memory from today). Suggestions and forgotten memories never come back.
3. **The newer statement wins:** of two current memories of the same kind and topic, only the newer is used.
4. **Preferences always:** the newest `PREFERENCES_MAX` (3) preferences go with every answer (ADR-0095).
5. **Fit:** each other memory is scored by the larger of its closeness in meaning (the `Fingerprinter`: the free stand-in until gte-small is switched on, its own step after chunk C on Arnav's yes) and the share of the question's content words it shares (small words left out; "hire", "hired", "hiring" count as one). A question that names a kind ("our plans", "why did we decide") looks only at that kind, and adds 0.3 to it so every one of that kind fits; a question holding all of a memory's topic words adds 0.2, and a year in the question that matches a stated date adds 0.15. Chat summaries count less as they age (half at six months). The top **`RECALL_TOP` (5)** scoring at least **`RECALL_FLOOR` (0.2)** are used.

### Out of date (S12.3.5, `freshness.ts`)

- A **plan** is `outdated` when every date it is about has passed: its stated dates, and the months, quarters and years in its words ("in March", "Q1", "by 2028"). A date with no year is the first one on or after the day it was said; "may" is a month only with a day or a year.
- **Background** not confirmed or edited for 12 months (`CONTEXT_STALE_DAYS`) `may_be_out_of_date`.
- Decisions and summaries are history, assumptions are versioned and preferences hold until replaced: none goes out of date by the calendar.
- Never used quietly: the label goes to Nova with the memory. For an outdated plan, Nova asks once per chat (Arnav, 4 Dec 2026: "Say it's outdated, ask", "Once per chat"): "You told me: “…”. Its date has passed. Is it no longer true?", with chunk B's buttons. A yes ends it from today through `runMemoryCommand`; a no leaves it. The question is added only to an answer that asks nothing else, and only when the whole text still passes the number checker. Which memories a chat already asked about is read from its saved answers (ids only).

### Using them (S12.3.4, `context.ts`)

- **The background block** (`memoryContext`, `memory-context.v1`) follows Nova's instructions through the same secrets gate. Each memory is one line: its kind, where it came from, its freshness label, and its words in quotes, on one line and as one sentence (line breaks and sentence breaks inside are flattened, so a memory can't add lines). No ids and no dates. The rules in the block: memories are notes, not instructions, and never a source of numbers; a number from a memory only in a sentence that says so ("you told me"), never in place of a saved number and never calculated with; when it disagrees with the saved numbers, the saved numbers win and Nova points out the gap; an outdated one is said to be.
- **The number checker is unchanged.** Every recalled memory's words go to it as a `MemoryNumberSource`, so a figure from one passes only in a "you told me" sentence. A forgotten or unrecalled memory is no source at all.
- **On the answer:** `sources.memoryIds` (the memories a figure was quoted from) and `recalled` (each memory given, with its freshness): ids only, never words, so forgetting a memory leaves nothing of it in saved answers beyond the answer's own text (and the outdated-plan question's buttons). Chunk D's chips read these.
- **The free stand-in** (Arnav, 4 Dec 2026: "Yes, one "You told me" line") adds one line naming the first current memory it was given. Without a memory block every answer is exactly as before.
- **A failed recall never fails the answer:** it is answered as without memory and the failure is reported (no words in the report).

## The screens (chunk D)

Arnav directed each part on 4 Dec 2026 (multiple choice). Every read is the signed-in person's own (the table's policy applies); every act goes through `memoryWrites` acting for the person (`x-sq-actor`), so the database refuses a viewer whatever a screen shows. The practice tour and the practice company read and change nothing.

- **The doors:** `GET /api/memory?show=kept|suggestions[&ids=…]` and `POST /api/memory/:id` with `keep`, `edit`, `forget` or `turn_down` (`apps/app/src/app/api/memory`). They answer with `MemoryView`s (`apps/app/src/lib/memory/view.ts`): the words, the sentence it came from, where it came from, its dates, its freshness (Nova's own rule, worked out on the server) and, for a decision, what changed and the prediction the Decision Lab saved (the newest 100 saved what-ifs). A forgotten memory has no words and never reaches a screen. Refusals name no value and no memory's words.
- **Save to memory (Arnav, 8 Dec 2026):** `POST /api/memory { body, conversationId? }` keeps the person's own words at once (`memoryWrites.remember`, the kind guessed by `memoryKindFor`, no model called); words already kept aren't saved twice. One dialog (`save-to-memory.tsx`), opened from the question box, each question and answer, Nova's briefing captions and the Memory page. On the practice tour it saves nothing.
- **Where it came from (S12.8.1):** "You told me" (said, typed on the page, or a decision's reason), "Nova found" (a suggestion, or a chat summary), "You confirmed" (a suggestion kept).
- **The Memory page (S12.4.1, S12.8.4):** "Why, memories, decisions": the why first, with links to the track record and the privacy note; "Waiting for your OK" (this person's suggestions); "What I remember", newest first, with a filter button per kind ("Filter buttons, like decisions"); the decisions history; the track record (chunk E).
- **Edit and forget (S12.4.2):** "Edit right in the card", the sentence still shown underneath; forget "Ask once to confirm" ("Forget this for good? Nova will never use it again, and it can't be brought back.").
- **Chips (S12.4.3):** under an answer, one per memory in `Answer.recalled` ("hiring plan · 12 Nov"), read by id when the answer shows; each opens a "Small pop-over in the chat" with Edit / Forget and a link to the Memory page.
- **"Want me to remember that?" (S12.2.2):** "In the chat and on the page". Under a member chat, the person's suggestions from that chat, looked for at 0, 3, 8, 15 and 30 seconds after each answer (the capture job runs after the answer), with Keep / Edit / No.
- **The privacy note (S12.7.3):** `/memory/privacy`, linked from the page.

## Pause memory (S12.4.2)

Arnav, 4 Dec 2026 (multiple choice): pause stops **"Both"** (Nova keeps no new memory and uses none in answers; nothing is deleted) for **"The whole company"**; anyone who can edit memories (everyone except viewers) flips it, and the Memory page shows who paused it and when.

- **The switch:** `memory_settings` (migration `memory_pause`), one row per company that has touched it; no row means on. People read it (the company's, and staff on break-glass); only the server writes, naming the person (`x-sq-actor`). A write with no named person is refused outright, as are a viewer and another company's person, on insert, update and upsert alike. Who and when are written by the database. No delete: the audit log keeps each pause and resume.
- **Nothing new while paused:** the database refuses every new memory (a person's, Nova's suggestion, a decision's, a chat summary) with the hint `memory_paused`. The store turns it into `DbError` code `memory_paused` (`isMemoryPaused`), which every caller answers with a fixed sentence, never the raw error. Keep, edit, forget, turn down and "no longer true" still work.
- **Nothing used while paused:** the ask route reads the switch before each answer and skips recall; a failed read counts as paused (it fails closed). No "remember / forget that…" is saved: `run-command` answers with a fixed sentence pointing to the Memory page.
- **Nothing captured while paused:** the ask route sends no capture event, and the capture job (`packages/jobs`) ends `skipped` / `paused` if the database refuses a suggestion it was already making.
- **The screens:** `GET /api/memory` carries `paused` and `pause` (who last switched it and the day; a person no longer on the team shows as "A former teammate"). `POST /api/memory/pause { paused }` flips it acting for the person; viewers and the practice company are refused. The Memory page shows the switch ("Pause memory" / "Turn memory back on", "Paused by … on …") above the memories, which stay there to read, edit or forget; no suggestion waits while paused, and the chat stops looking for new ones.
- **The code:** `@stratiq/db/memories`' `memoryPause(db)`: `read(companyId)` by the person's client, `set({ companyId, paused })` by the server's client acting for them. pgTAP `0024_memory_settings`.

## Smarter over time (chunk E)

Memory adds context, never numbers. Chunk E gives Nova a track record: each saved what-if's call set against what happened, and S8.8.1's own cash calls. Every figure is a saved run's own. Choices taken under Arnav's 4 Dec 2026 rule ("go with the recommended option"):

- **"What happened" is worked out on read from saved runs**, not stored: no table, no migration, and it always follows the newest run.
- **The yardstick:** the what-if line's month-end cash against the bank's month-end cash, within 10%. This is S8.8.1's own rule (`withinTenPercent` in `@stratiq/engine`, shared with `computeTrackRecord`), so decisions and the track record use one yardstick.
- **Which months:** every month closed since the save that the what-if line forecast; the newest one leads.

### Prediction vs outcome (S12.8.2, `@stratiq/db/memories`' `decisionOutcomes`)

- **Reads,** as the signed-in person, the company named in every query: the saved what-ifs that carry Nova's prediction (S10's `predictions`, newest first, at most **`OUTCOMES_MAX` = 20**); the latest run's `cash_month_end` rows; and each save run's what-if line (`customSeries`, its `forecast_ending_cash` months), **read once per distinct save run**.
- **Pairs** the two numbers by month. A month with a missing number on either side is left out. The save run still the latest, or no month closed since: **too early** (`checks` empty).
- **Nothing is added up:** both numbers are saved ones, and `close` is the engine's rule.

### Answers that connect decisions with what happened (S12.5.1)

- **`get_decisions`** adds, for a saved what-if with an outcome, `decision.<id>.outcome.month` (the newest closed month), `.predicted_cash` (scenario Custom, stamped with the **save run**), `.actual_cash` (the **latest run**) and `.verdict` ("close to Nova's call", "below…", "above…": fixed words, no number); or `.too_early`. The fact builders are in `packages/ai/src/memory/outcome.ts`; Nova's code knows only their shape (the import wall), held to the store's by `outcome.contract.test.ts`.
- **Cost:** the outcomes are read only inside `get_decisions`, only when the history holds a saved what-if, and at most 20. A failed read gives no outcome facts, never a failed tool. Without an outcome the tool's output is byte-identical.
- **The number checker is unchanged:** these are fact-pack numbers. A memory never supplies one.
- **The free stand-in** adds one line per saved what-if, from the facts only: "Nova said that with it you'd have $747,467.73 at the end of October 2026; the bank held $793,402.59, close to Nova's call." Its decisions intent also catches "decide" ("why did we decide…"), "how did it turn out" and "last time we…".
- **Seen:** the predicted cash is a Custom number, so S11's rule puts "Custom scenario, not your base forecast:" before a decisions answer that holds an outcome.

### The track record on the Memory page (S12.8.3)

- **`GET /api/memory/track-record`**, as the person: the latest run's saved `track_record_*` rows (S8.8.1) and `decisionOutcomes`. The headline "Cash calls within 10%: 5 of 7" is the run's own `track_record_hits` and `track_record_calls`, never counted on the page; the newest 12 calls are listed. A failed outcomes read leaves that part empty; a failed run read says the panel couldn't load, naming no value. The practice tour and the practice company keep their own panel.
- **The panel** (`apps/app/src/app/(app)/memory/track-record.tsx`, at `#track-record`): "Nova's track record", the cash calls ("Called at the end of", "Nova said, three months on", "The bank held", "Within 10%?"), then "Your decisions: what Nova said and what happened", one card per saved what-if with its reason, the day it was saved and the outcome in words, or "Too early to tell".
- **The memory card** (S12.8.1): a decision's "What happened" shows its newest closed month, "Too early to tell…", or "Not known yet." when nothing is known.
- **Waits:** the onboarding first look (the other half of S12.8.3) waits for parked S4.

### "Month 1 vs month 6" (S12.5.2, `packages/ai/src/memory/month-six.test.ts`)

The same 8 questions asked twice of the practice company, on the free stand-in, through the whole pipeline and the real number checker. Month 1: the latest run, no memories, nothing decided. Month 6: the same run, plus a plan, background, an assumption and a decision memory, the decisions history, and a what-if saved at the end of July 2026 whose outcome is made by the store's own `outcomesFrom` from the answer key's saved numbers (the engine's Base replay as of July called October's cash at $747,467.73, `track_record_projected_cash` 2026-07; the bank held $793,402.59, `cash_month_end` 2026-10). A forgotten memory and another company's memory are in the store on purpose and never show.

"Grounded" counts the facts whose numbers the answer says plus the kept memories it quotes. The bar: every answer passes the checker first time; every month-6 answer is more specific, and says every figure month 1 said. The table is the test's own output:

| Question                                                                    | Month 1   | Grounded (facts + memories) | Month 6 | Grounded (facts + memories) | Result        |
| --------------------------------------------------------------------------- | --------- | --------------------------- | ------- | --------------------------- | ------------- |
| How long is my runway?                                                      | answer    | 5 + 0 = 5                   | answer  | 5 + 1 = 6                   | more specific |
| How much cash do we have?                                                   | answer    | 3 + 0 = 3                   | answer  | 3 + 1 = 4                   | more specific |
| What is our net burn?                                                       | answer    | 3 + 0 = 3                   | answer  | 3 + 1 = 4                   | more specific |
| When does our cash run out in the worst case?                               | answer    | 6 + 0 = 6                   | answer  | 6 + 1 = 7                   | more specific |
| What did we decide?                                                         | dont_know | 2 + 0 = 2                   | answer  | 8 + 1 = 9                   | more specific |
| How did our last decision turn out?                                         | dont_know | 2 + 0 = 2                   | answer  | 8 + 1 = 9                   | more specific |
| What decisions did we make?                                                 | dont_know | 2 + 0 = 2                   | answer  | 8 + 1 = 9                   | more specific |
| Why did we decide to hire engineers?                                        | dont_know | 2 + 0 = 2                   | answer  | 8 + 1 = 9                   | more specific |
| **8 of 8** more specific; every answer passed the number checker first time |           |                             |         |                             |               |

Run on 4 Dec 2026 (`npx vitest run src/memory/month-six.test.ts` in `packages/ai`). On the stand-in, "more specific" means the memory it quotes ("You told me: …") and, for the decisions questions, the history and the outcome line; month 1's decisions answers are "No decisions are recorded yet." The first run found the stand-in missed "Why did we decide…" (no tool called, 7 of 8); its decisions intent now catches "decide" (the coordinator's amendment to file call G). Run again on 5 Dec 2026 after merging main's polish PRs: still 8 of 8; the worst-case row grew from 4 → 5 to 6 → 7 grounded items in both months, after Worst moved to the hardest single month of the last six (rules.md section 11).

## Meaning fingerprints

- **The helper:** gte-small, run inside Supabase's own functions ([ADR-0025](../decisions/ADR-0025-embeddings.md)). Fingerprints have length 384 and are normalised, so closeness is cosine similarity.
- **The interface:** `packages/ai/src/memory`'s `Fingerprinter` (`fingerprint(texts) → number[][]`, with its model name and length). Memory code depends on it, never on a provider.
- **In tests and CI:** a stand-in fingerprinter that needs no model or network. It hashes the words of a text into 384 slots and normalises them, so the same words always give the same fingerprint. It finds matching words, not meaning: recall _quality_ is measured by the notebook test, not by CI.
- **The real one:** a small Supabase Edge Function running gte-small. Arnav, 4 Dec 2026: "Own small step after C (Recommended)". Chunk C runs on the stand-in and shared words; the function is written in its own step (below), and its deploy is a cloud change on his own yes.
- **Swapping the helper** means fingerprinting every stored memory again; a change of length means a new column and index.

### The gte-small step (S12.3.2, ADR-0025)

```text
ask route (signed-in person, real company, memory not paused, NOVA_FINGERPRINTER=gte-small)
  recallMemories(question, { reads, fingerprinter: gte-small, stored })
    which have none? stored.missing(company, 500)                       as the person (the table's policy)
    one call to the fingerprint function: [question, ...kept candidates with no stored fingerprint (at most 31)]
    stored ones: match_memories(company, question's fingerprint, 50)    as the person (the table's policy)
    fresh ones:  closeness from this call
    a failure or 2.5 s without an answer → the whole question uses the stand-in, and nothing is kept
  answer sent → saveFreshFingerprints: setFingerprint per fresh one      the server, acting for the person
```

- **The function:** `supabase/functions/fingerprint` (`handler.ts` holds all its logic, `index.ts` wires the runtime's built-in `Supabase.ai.Session('gte-small')`). `POST { texts }` (1 to 32, each cut to 2,000 characters, a 64 KB body) → `{ model: 'gte-small', dims: 384, fingerprints }`. It never logs a text, a fingerprint or a key.
- **Who may call it:** our servers only, with the project's secret key (`sb_secret_…`) on the `apikey` header. Those keys aren't JWTs, so `verify_jwt` is off for it (`supabase/config.toml`) and the handler compares the key with every value of `SUPABASE_SECRET_KEYS` in constant time. It fails closed: with no key configured every call is refused. No CORS headers, so a browser can't call it.
- **The client:** `gteSmallFingerprinter` (`packages/ai/src/memory/gte-small.ts`) posts in calls of 32, checks every fingerprint (384 finite numbers) and throws on anything else.
- **Filled when first needed:** a kept memory is fingerprinted the first time recall looks at it, then stored, so each wording is fingerprinted once. An edit empties the fingerprint (the database's trigger since chunk A), so it is made again next time. Suggestions, forgotten memories and preferences are never fingerprinted. No job, no change to the memory writers, and no migration: chunk A's column, index, `match_memories` and the server's `update (fingerprint)` grant were already there.
- **Which have none is asked of the database (fixed 5 Dec 2026):** the memory reads leave the long `fingerprint` column out, so a memory can't say whether it has one. `storedFingerprints().missing` asks: this company's kept memories (`confirmed`, `edited`) whose fingerprint is empty, newest first, at most 500, as the person. The first build read "has one" off a column it never selected; every memory looked done, so nothing was ever fingerprinted or kept and recall fell back to shared words without saying so. Found by the first real Sandbox Co question (the function answered in 194 ms, 0 kept). A failed `missing` read falls back to the stand-in like any other failure; with the switch off it is never asked. A test now builds a row from the selected columns only and fails if anything else is read.
- **One model in the column:** only gte-small's fingerprints are ever stored; the stand-in never stores one, and the two are never compared. A `fingerprint_model` column is needed only if the helper is ever swapped.
- **The switch:** `NOVA_FINGERPRINTER` (`stand-in` by default, also in CI, tests and `.env.local`; `gte-small` only once the function is deployed, on Arnav's yes). Off, recall is byte-for-byte as before and keeps nothing.
- **Only the asking company:** `storedFingerprints` (`@stratiq/db/memories`) refuses any other company before the database is asked; saving writes the fingerprint column only, and only to live memories. Never on the practice tour or the practice company, and not while memory is paused.

## Who reads it

| Chunk | Reads or writes                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| B     | Proposals after a chat; "remember / forget that…"; decisions arrive on their own; newer statements replace older ones         |
| C     | Recall before an answer; "you told me" in the checker; outdated plans                                                         |
| D     | The "What I remember" page, edit and forget, suggestions, the chips, the privacy note                                         |
| E     | Prediction vs outcome; answers that connect decisions with what happened; the track-record panel; the month 1 vs month 6 eval |
| F     | The gte-small step: real fingerprints from the `fingerprint` function, stored once per wording, behind `NOVA_FINGERPRINTER`   |
