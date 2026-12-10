# Wiring the AI CFO to the database and the app

Back to the [AI CFO index](README.md).

`packages/ai` is a library. It has no database, no routes and no screens. Everything it needs from outside comes through a small interface with an in-memory implementation for tests. This page says exactly what the **accounts lane** (database, routes) and the **app lane** (screens) must add to make it live.

## 1. `RunReader` (reads saved runs)

Interface: `packages/ai/src/run/reader.ts`. In-memory version: `InMemoryRunReader`.

The Postgres adapter implements each method over the engine read API (S8.7), the decisions read API (S10.4.2) and the action items (S13). **Every query runs as the signed-in user through RLS**, never with the service role. Each method receives the company id that the toolset was created with; the adapter must also filter by it.

| Method                                                                     | Reads from                        | Notes                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `latestRun(companyId, kind)`                                               | engine runs                       | `kind` is `standard` or `custom`. Returns the header: `runId`, `rulesVersion`, `createdAt`, `dataAsOf`, `lastSyncedAt`, the rule constants, the flags (history months, capped growth, non-USD rows) and the withheld metrics with reasons                                  |
| `metrics(companyId, runId, { metric, month?, scenario?, includeChange? })` | run results                       | With `includeChange`, also the rows named `<metric>.change_mom` (cents) and `<metric>.change_mom_pct` (basis points). **The engine must save these changes**; the AI never subtracts. The engine reader gives them for Gross Burn and MRR from the saved insights (S8.8.4) |
| `evidence?(companyId, runId, rowsRef)`                                     | the read API's `evidenceCounts`   | Optional (S11.8.1): the rows behind one number, for the answer's evidence line; a reader without it gives no line                                                                                                                                                          |
| `series(companyId, runId, { metric, scenario?, fromMonth?, toMonth? })`    | run results                       | Forecast points carry `confidence: 'lower'` from month 13                                                                                                                                                                                                                  |
| `drivers(companyId, runId, { metric, month?, includeChange? })`            | run results                       | Ranked items with current, prior and the saved change                                                                                                                                                                                                                      |
| `sourceRows(companyId, runId, { rowsRef, page, pageSize })`                | drill-down (S8.7.2)               | Each row carries its `companyId`; the toolset rejects any other                                                                                                                                                                                                            |
| `scenarios(companyId, runId)`                                              | run results, S10's `customSeries` | Base, Best and Worst from the run's as-of numbers; the Custom line only through S10's reads                                                                                                                                                                                |
| `assumptions(companyId, { limit })`                                        | S10's `assumptionVersions`        | The saved what-if versions, newest first                                                                                                                                                                                                                                   |
| `decisions(companyId, { kind?, limit })`                                   | S10's `decisionEvents`            | Newest first                                                                                                                                                                                                                                                               |
| `syncStatus(companyId)`                                                    | connections and sync log          | One entry per source with `status` and `lastSyncedAt`                                                                                                                                                                                                                      |
| `actionItems(companyId, { status? })`                                      | action items (S13)                | Messages are written by fixed rules                                                                                                                                                                                                                                        |

### What the engine lane owes

- ~~An adapter once the engine's run output is on `main`.~~ Done 30 Nov 2026: `engineRunReader({ source })` in `packages/ai/src/run/engine-reader.ts` reads the engine's read API (S8.7); see [tools](tools.md#on-the-real-saved-run-s1111-30-nov-2026).
- Saved month-over-month changes for every monthly metric (S8.8). The gap between our MRR and Stripe's figure is saved (`stripe_mrr_gap`, S8 chunk E).
- The metric names in `packages/ai/src/facts/catalogue.ts`, or a mapping to them.

## 2. The model and the streaming route (S11.2.3)

The route is the accounts lane's. The library gives it one call: `askCfo(input, deps)`.

**Route:** `POST /api/nova/ask` (Node runtime, not Edge: the SDK and the 45-second limit need it). The limit runs on the real clock (`AskDeps.clock`), even in the sample tour, whose answers are dated at its sample date; a step cut off by it gives the limit answer, or the could-not-check line for a rewrite, whatever name the SDK gives the cut-off (it says `APIUserAbortError`; fix, 10 Dec 2026). Built in S11.4.1; see "Built" below for where it differs.

Request body (JSON):

| Field            | Type          | Rule                                                |
| ---------------- | ------------- | --------------------------------------------------- |
| `question`       | string        | required, 1 to 2,000 characters                     |
| `conversationId` | string (uuid) | optional; a new conversation is created when absent |

There is **no company field**. The server reads the company from the signed-in user's membership and passes it as `deps.companyId`. A body that carries a company id is ignored.

Response: `text/event-stream`. One Server-Sent Event per pipeline event, `event:` set to the type and `data:` to the JSON below.

| `event`        | `data`                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `status`       | `{ "stage": "reading" \| "checking" \| "rewriting", "tool"?: string, "message": string }`                       |
| `answer_delta` | `{ "text": string }` (checked text only)                                                                        |
| `answer`       | `{ "conversationId": string, "messageId": string, "answer": Answer }` (the shape in [pipeline.md](pipeline.md)) |
| `error`        | `{ "code": "rate_limited" \| "budget_reached" \| "internal", "message": string }`                               |

Before streaming, the route answers `401` when signed out, `400 {"ok":false,"errors":{...}}` on a bad body and `429` when a limit is hit (section 4).

What the route builds:

```ts
const model = (await createAnthropicModelClient(process.env.ANTHROPIC_API_KEY)) ?? new StandInModel();
const run = askCfo(
  { question, history, priorPacks, conversationId },
  { companyId, reader, model, checker: createDefaultChecker(), now: () => new Date(), checkerLog, persona },
);
```

- `reader`: the Postgres `RunReader` (section 1), created with the user's Supabase client so RLS applies.
- `history` and `priorPacks`: the earlier turns of this conversation and the fact packs their tool calls returned (stored with each answer, section 4), so numbers already looked up can still be said.
- `persona`: the one config value for the assistant's name (ADR-0029).
- `ANTHROPIC_API_KEY` is read on the server only and never reaches the browser. With no key, answers come from the stand-in and carry `meta.standIn: true`; the chat should show a small "practice mode" note when it is true.

### Built (S11.4.1, 2 Dec 2026)

The route is **`POST /api/nova/ask`** (`apps/app/src/app/api/nova/ask/route.ts`; the steps, apart from the web plumbing, are in `apps/app/src/lib/nova/ask-flow.ts` and tested there). Where it differs from the plan above:

- **Real Claude needs two switches:** `ANTHROPIC_API_KEY` **and** `NOVA_LIVE_MODEL=1` (`lib/nova/model.ts`). With either missing, the free stand-in answers. So a key copied into `.env.local` never spends by accident; the practice tour always uses the stand-in.
- **The events as built:**

  | `event`        | `data`                                                                                                           |
  | -------------- | ---------------------------------------------------------------------------------------------------------------- |
  | `chat`         | `{ "conversationId": string }`, first, for a signed-in member: the chat the question is saved in                 |
  | `status`       | `{ "stage": "reading" \| "checking" \| "rewriting", "message": string }` (no `tool` field)                       |
  | `answer_delta` | `{ "text": string }` (checked text only)                                                                         |
  | `answer`       | `{ "conversationId": string \| null, "messageId": string \| null, "answer": … }`                                 |
  | `error`        | `{ "code": "internal", "message": string, "conversationId": string \| null }`, so a failed answer keeps its chat |

- **The `answer` event** carries the answer without its bookkeeping: `meta` keeps only `model`, `standIn` and `promptVersion` (the tool calls, token counts and cost stay on the server). `conversationId` is `null` only on the practice tour; `messageId` is `null` there and when the answer couldn't be saved (the answer is still shown, and the failure goes to error monitoring).
- **A stream that ends with no `answer` or `error`** (the 60-second limit, a dropped connection) is shown in the chat as "Nova's answer was cut off. Please ask again."
- **Refusals before streaming** are plain JSON `{ ok: false, code, message, errors? }`: `401 signed_out`, `403 no_company`, `403 cross_site`, `400 bad_request`, `415` (not JSON), `429 budget_reached | rate_limited | still_answering` (with `Retry-After`), `404 no_such_chat` (a chat that isn't the person's own, or is deleted), `500 internal` (the limits or the saving failed before anything was asked).
- **One question at a time per person** (`still_answering`, `Retry-After: 5`): held in the server's memory, so it holds on one server; an entry older than 90 seconds is forgotten. Two questions sent at the same instant to two servers can each pass the minute and day limits; making the limits one atomic database step is a follow-up (it needs a migration).
- **Only the app's own pages** may ask, delete or bring back a chat (`lib/nova/request-guard.ts`): `Sec-Fetch-Site` must be `same-origin` (or `none`), or without it the `Origin` must be the app's; asking must be `Content-Type: application/json`.
- **The newest 12 messages** of a chat (and their fact packs) go with a new question, so a long chat doesn't grow each question's cost.
- **Newer numbers since the chat began (fix, 5 Dec 2026):** before a follow-up, when an earlier answer read a saved run, the route reads the company's latest standard run (`reader.latestRun`). If any earlier pack from a standard run is from an older run, `freshPriorPacks` (`ask-flow.ts`) keeps only the packs stamped with the latest run (unstamped and Custom packs go too; the tools read them again if needed), so the number checker no longer accepts the older run's figures. Nova is told so (`CHAT_NEWER_CONTEXT`), and the first such answer's `answer` event carries `newerSinceChat: true`; the card says "Your numbers were refreshed since this chat began, so this answer uses the newer ones." (Arnav, 5 Dec 2026: "Two wordings"). Once an answer has read the latest run, later follow-ups drop the older packs without the note. A chat whose earlier packs are all from the latest run is passed on unchanged, and a failed read leaves it as it was (reported, never failing the answer). Found on Sandbox Co: a chat begun before a new QuickBooks sync answered its follow-up from both runs.
- **The practice tour:** `?practice=1` needs no sign-in, reads only the practice company's run, saves nothing, ignores a chat id, and is limited to 30 questions per 10 minutes per address (`nova-ask-practice`). Its answers are judged on the morning after the practice run's date (`PRACTICE_NOW`), as the practice company always is. It keeps no chats on the server, so the browser sends the visit's earlier turns as `history` (at most 12, each at most 4,000 characters; read only on the tour, which always uses the stand-in).
- **Memory commands (S12.2.3, 3 Dec 2026):** "remember that…", "forget that…", "… is no longer true" and the yes or no to Nova's one question are answered without a model call (cost 0), by `runMemoryCommand` from `@stratiq/ai`. Only a signed-in member of a real company gets them: the route builds `memoryCommandDeps` for that person (writes acting for them, `x-sq-actor`). The practice tour and the practice company never do, so their questions go to Nova as before. Details: [memory-model.md](memory-model.md#how-memories-arrive-chunk-b).
- **The sync time:** a real company's reader gets `syncStatus` from its QuickBooks and Stripe connection rows, so "data as of" and "how sure" use the real last sync.
- **The saved what-ifs and decisions (S11 piece K, 2 Dec 2026):** the route (`apps/app/src/app/api/nova/ask/route.ts`, member path) passes S10's reads in beside `syncStatus`: `engineRunReader({ source, syncStatus: connectionSyncStatus(serverDb), whatIfs: decisionReads(userDb) })`, the signed-in person's own client so RLS applies, with `decisionReads` from `@stratiq/db/decisions`. Nova's own code may not import it (the import wall: `packages/ai` reads only `@stratiq/db/engine-runs`), so the route hands it in; `what-ifs.contract.test.ts` holds the two shapes together. A reader without it says "not available yet" for `get_assumptions` and `get_decisions`. The route also passes S10's trial, `tryWhatIf: (companyId, whatIf) => trialRun(<the same read source>, companyId, whatIf)`, for the hire question (S11.8.7, piece L); without it `try_hire` is "not available yet". The practice tour and the practice company pass `NO_SAVED_WHAT_IFS` (nothing can be saved there), so Nova says "You haven't saved a what-if yet." and "No decisions are recorded yet.", as for a new company (Arnav, 2 Dec 2026: "Nothing saved yet (Recommended)").

### "Ask about this" (S11.4.3, 2 Dec 2026)

Arnav, 2 Dec 2026: "Answer that number, say if it changed". A question written in by "Ask about this" (a card, or the rows drawer) carries the saved number it is about:

| Field   | Type   | Rule                                                                                                                                                                                                                                                                                                |
| ------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `about` | object | optional; `{ run_id, metric, period, scenario }`. `run_id` 1 to 100 of `A-Za-z0-9_.:-`; `metric` a metric key (`net_cash_burn`, `expense_by_vendor:qb:vendor:207`); `period` `as-of` or `YYYY-MM`; `scenario` `""`, `base`, `best`, `worst` or `custom`. Anything else is `400` with `errors.about` |

- **What Nova is told** (`aboutContext` in `ask-flow.ts`): one line after its instructions (the pipeline's `context`), built only from those checked fields: which number the founder pressed it on, and "answer about that number first, whatever the wording". The free stand-in goes by the question's words, so it ignores the line; real Claude reads it.
- **"Say if it changed":** the route compares `run_id` with the company's latest standard run (`reader.latestRun`). When they differ, Nova is told the page showed an earlier run, and the `answer` event carries `refreshed: true`; the card says "Your numbers were refreshed after this page opened, so this answer uses the newer ones." The run named in the request is never read: answers always come from the latest saved run.
- **The words:** the cards' questions are their own (the cash card: "What's behind our cash in the bank today?"). The rows drawer offers "Ask Nova about this" only for the numbers Nova answers directly, first figure first, on the stand-in (`lib/nova/ask-about.ts`, checked by its test): cash, projected runway, the four burns, MRR, ARR, net income, the lowest projected balance. Not yet (Nova answers a different number first, or none): Income, Expenses, Cost of goods sold, one vendor's spending, one customer's or plan's MRR, MRR's moves, the cash-out month, single forecast months, and any case with no saved value.
- **The cost is recorded once, whatever happens:** after the answer is saved, when saving it fails, when the answer fails part-way, or when the tab closes. It is what the model actually used (each model turn's tokens added up), so a failed answer's spend still counts towards the month.
- **A closed tab** stops the writing but not the work: the route keeps reading the answer to its end, so it is saved and its cost recorded.

**Earlier chats** (`apps/app/src/lib/nova/chats.ts`): `GET /api/nova/chats` (the person's own shown chats, newest first, at most 50), `GET /api/nova/chats/:id` (reopen: questions and saved answers; an owner or admin may also open a teammate's shown chat, as the database allows), `DELETE /api/nova/chats/:id` (hide, own chats only), `POST /api/nova/chats/:id/restore` (bring back, own chats only). Reads use the person's own client; hide and bring back use the server's client acting for the person, after checking the chat is theirs.

**The screens:** the drawer and the full "Ask Nova" page (`/ask`; on the tour `/design/app/ask`) share one chat (`components/nova/chat/chat-provider.tsx`).

Later sections of this page are added by the chunks that need them: feedback and the checker log are section 6 (chunk J); memory is S12's.

## 4. Limits and keeping chats (S11.5.2, S11.5.3)

Pure rules in `packages/ai/src/limits/limits.ts`. The route asks them before each question; they read no clock and no table, so the route passes in what it read.

**Arnav's numbers (30 Nov 2026, multiple choice):** "$20 a month (Recommended)" of AI spend per company, "20 a minute, 200 a day (Recommended)" per person, and "12 months (Recommended)" to keep a chat.

| Rule                                         | What the route passes in                                                                            | When it says no                                                                                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `decideAsk(...)`, the budget                 | `spentThisMonthMicroUsd`: the sum of the saved answers' `meta.costMicroUsd` over `budgetMonth(now)` | One more question at its cost cap (S11.2.3, $0.15) could pass the company's $20 this month. `budget_reached`, until the 1st of next month (UTC). Checked first: waiting would not help |
| `decideAsk(...)`, per person                 | `previousAsksMs`: when this person's questions were accepted in the last 24 hours                   | 20 in any rolling minute, or 200 in any rolling 24 hours. `rate_limited`, with how long to wait                                                                                        |
| `retentionCutoff(now)`, `isPastRetention(…)` | The chat's last message time                                                                        | A chat whose last message is more than 12 months old is deleted (a nightly job, with the tables). A date that can't be read is kept                                                    |

On a no, the route answers `429` with `Retry-After` (seconds, rounded up) and `{ "ok": false, "code": …, "message": … }`; the message is plain English for the chat ("Nova has used this month's AI allowance for your company. She can answer again from 1 December."). The stand-in costs nothing, so it never uses up the budget; the per-person limit still applies to it.

The month is the calendar month in UTC (a company in California sees it roll over on the afternoon of the last day). The cap is checked before each model turn, so a month can end up to one model turn over $20, never a whole question.

The inputs come from the tables in section 5: `conversationWrites(db).limitInputs({ companyId, userId, now, monthFrom: budgetMonth(now).from })` returns `{ previousAsksMs, spentThisMonthMicroUsd }` (the spend is added up in the database by `nova_spend_since`, since a read returns at most 1,000 rows).

## 5. Chats and what they cost (S11.5.1)

Migration `nova_conversations`; code `@stratiq/db/conversations`; database tests pgTAP 0020; columns in the [data dictionary](../data/dictionary.md#novas-chats-and-what-they-cost-s115).

**Arnav's choices (30 Nov 2026, multiple choice):** a chat is read by **"The person + owner/admins"**; StratiqAI staff **"Only with break-glass (Recommended)"**; deleting a chat is **"Hidden, kept 30 days"**. Following from them: only the person hides or brings back their own chat, and a hidden chat drops out of owners' and admins' view.

| Table                   | Holds                                                                                                         | Who reads                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `conversations`         | One person's chat: title (the first question), start, last message, `hidden_at`                               | The person (hidden too); owners and admins (shown only); staff on break-glass |
| `conversation_messages` | Every question and answer; an answer keeps its whole `Answer`, its fact packs and its run IDs                 | As its chat                                                                   |
| `nova_usage`            | When each question was accepted and what it cost; kept apart from chats, so deleting one never resets a limit | The person (their own); owners and admins; staff on break-glass               |

Only the server's own key writes, and it must name the person in `x-sq-actor` (a write without it is refused); the database checks the person is the chat's and is still in the company. Every time (a chat's start, a message, a question) is the database's own, so nothing can be backdated out of the limits or the 12 months. What the route does around `askCfo`:

1. `decideAsk(...)` on `limitInputs(...)` (section 4); on a no, `429`.
2. `recordAsk({ companyId, userId, model })`: the question counts towards the limits from here.
3. A new chat: `startConversation({ companyId, userId, firstQuestion })`. Then `addQuestion(...)`.
4. The earlier turns and their fact packs: `conversationReads(db).messages(companyId, conversationId)` gives `history` and `priorPacks` (section 2).
5. After the answer: `addAnswer({ text, answer, factPacks, runIds })` (the packs from `onFactPack`, the runs from `answer.sources.runIds`), then `finishAsk({ usageId, costMicroUsd: answer.meta.costMicroUsd, messageId })`. As built (S11.4.1), `finishAsk` runs once in every case, with the cost the model's turns actually used and `messageId` null when there is no saved answer (section 3, "Built").

**"Delete this conversation":** `hideConversation(...)` hides it at once (the database stamps the time); `restoreConversation(...)` brings it back within 30 days; a hidden chat takes no new messages. **The clean-up:** `purge_nova_data()` removes chats hidden 30 days ago, chats whose last message is over 12 months old and question records over 12 months old, each removed chat with an audit entry. It runs on demand (`conversationWrites(db).purge()`); putting it on a nightly schedule is S13's (`packages/jobs`).

**The audit log:** a chat started, hidden, brought back or removed is an entry (who, which chat, when); a message is not, and no entry holds a title or words.

## 6. Feedback and blocked drafts (S11.4.5, S11.3.4)

Migration `nova_review`; code `@stratiq/db` (`reviewWrites`, `reviewReads`, in `packages/db/src/nova-review/`); database tests pgTAP 0021; columns in the [data dictionary](../data/dictionary.md#novas-feedback-and-blocked-drafts-s1145-s1134). Arnav, 2 Dec 2026: "You go with all recommended options and build"; staff see a client's words "Only with break-glass" (30 Nov).

| Table                   | Holds                                                                                                                          | Who reads                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `nova_answer_feedback`  | One row per answer: the asker's latest thumb (`up`, `down`) and an optional note (1 to 500 characters)                         | The asker (their own); staff on break-glass. Admin and support staff: the summary, no words |
| `nova_checker_failures` | A draft the number checker blocked: the question, the draft, the numbers that failed, attempt 1 or 2, model and prompt version | Staff on break-glass only. Admin and support staff: the summary, no words                   |

**A thumb** (`POST /api/nova/feedback`, `lib/nova/feedback.ts`): `{ messageId, rating, note? }` from the app's own pages only. The person is checked first (`401`, `403`), then the body (`400` with `errors`), then that the answer is in one of their own shown chats, read with their own client (`404` otherwise); then `reviewWrites(serverDb).saveFeedback(...)` saves it through the server's key acting for them (`x-sq-actor`). The database checks it all again: an assistant answer in that company, the asker's own shown chat, the person still in the company; on a change only the thumb and the note move. The practice tour sends nothing ("Practice tour: feedback isn't saved."). A reopened chat brings back the person's own thumbs (`reviewReads(userDb).ratings(...)`).

**A blocked draft:** the route passes `askCfo` a `checkerLog` (`blockedDraftLog` in `lib/nova/review-log.ts`), called for each draft the checker refuses (attempt 1, and 2 if the rewrite fails too). It logs only against a saved chat (the practice tour logs nothing), cuts the question at 4,000 characters and the draft at 20,000, and a failed log never stops the answer: it goes to the same error log as a failed save.

**The staff lists:** `nova_review_blocked(staff_user_id, limit)` and `nova_review_feedback(staff_user_id, limit)` (at most 200 rows, newest first) return when, which company, the attempt and how many numbers failed, or the thumb and whether there is a note, with `words_open` true where that staff member holds an open break-glass for that company. They are the server's key only (`nova_review_server_only`, the 20 Nov advisor rule: no SECURITY DEFINER function a signed-in person can call). The page checks the session first (`requireStaff(['admin', 'support'])`) and passes the staff member's own id from it, never one from the request, through `reviewSummary(serverDb)` in `@stratiq/db`; inside, the functions check that id's staff role again (admin or support, active) and give nothing to anyone else. The words themselves are read from the tables, whose policies allow them only under that break-glass. The admin console's **Nova review** page (`/admin/nova-review`) shows both lists; a row without break-glass says "Words hidden: open break-glass on the client's page to read them."

**Kept as long as the chat:** both tables are removed with their chat (hidden 30 days, or 12 months after its last message), so the clean-up needs no change. **The audit log:** a thumb given, changed or removed, and a draft logged or removed, are entries; a change names the fields, and no entry holds a note, a question, a draft or a number.
