# Screen spec · Ask, the AI CFO (S2.5.5)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

A founder asks a question in their own words and gets an answer from their own numbers, with the sources one click away and the "why" of past decisions remembered. The AI CFO explains numbers; it never produces them. Every figure in an answer comes from a saved engine run and is checked before it is shown. The assistant's name is read from one config value (`AI_CFO_NAME`, currently "AI CFO"; see [ADR-0029](../../../../decisions/ADR-0029-ai-cfo-name-and-voice.md)); no screen hard-codes a name.

## Where it lives

|                           | URL                                                                 |
| ------------------------- | ------------------------------------------------------------------- |
| Full page                 | `/ask` · a conversation: `/ask?c=<id>` · prototype `/prototype/ask` |
| Side panel, on every room | `<room>?ask=1`, e.g. `/home?ask=1`                                  |
| Pre-filled from a metric  | `<room>?ask=1&about=<metric>&run=<run id>`                          |
| What I remember           | `/ask/memory` · prototype `/prototype/ask/memory`                   |

## Layout

Full page: conversation list on the left, the thread in the middle, composer at the bottom. The side panel is the thread and composer only, about 420px wide, beside the room (the room stays usable).

```
+---------+--------------+-------------------------------------+
| Sidebar | Conversations| Ask the AI CFO     [What I remember]|
|         | + New        |-------------------------------------|
|         | Why did burn |  You: Why did Net Cash Burn go up?  |
|         |  go up?      |                                     |
|         | Biggest cost |  AI CFO: Net Cash Burn was $36,200  |
|         | Runway if... |  in October, up $2,100 ...          |
|         |              |  [Net Cash Burn · Oct] [Payroll]    |
|         |              |  using: hiring plan, 12 Nov         |
|         |              |  Data as of 31 Oct 2026 · Run #R-.. |
|         |              |  (up) (down) (copy)                 |
|         |              |-------------------------------------|
|         |              | [ Ask about your numbers...   Send ]|
+---------+--------------+-------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Numbers inside answers are rendered as Num, so they blur with the privacy toggle and open the drill-down.

### Chat (full page and side panel)

| Element                            | Component from `@stratiq/ui`   | Data source                                       | Behaviour                                                                                                                                                  |
| ---------------------------------- | ------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversation list (full page only) | — (list), Button               | `conversations`                                   | "New conversation", titles by first question, most recent first. Delete with confirm                                                                       |
| Thread                             | — (message list)               | `messages`                                        | The founder's messages on the right, answers on the left. New answers are announced to screen readers                                                      |
| Answer text                        | — with Num                     | The answer, with every figure tied to a run value | Streams in. Plain English first, the technical term second                                                                                                 |
| Source chips                       | Chip                           | The run rows each figure came from                | Under the answer: "Net Cash Burn · Oct 2026", "Payroll · 14 rows". A chip opens the drill-down drawer at those exact rows ([drill-down.md](drill-down.md)) |
| Memory chips                       | Chip (muted)                   | Memories used for this answer                     | "using: hiring plan, 12 Nov". Opens that memory in "What I remember"                                                                                       |
| Data line                          | — (muted text)                 | Run ID and as-of date stored with the answer      | "Data as of 31 Oct 2026 · Run #R-0412" under every answer                                                                                                  |
| Custom scenario label              | StatusPill                     | Answer metadata                                   | "Custom scenario" on any answer that explains a Custom scenario                                                                                            |
| Feedback                           | Button (icon) ×3               | `messages` feedback                               | Thumbs up, thumbs down (opens an optional note), "Copy answer"                                                                                             |
| Suggested questions                | Chip                           | Generated from the latest run                     | Shown on an empty chat and after each answer (up to 3)                                                                                                     |
| Composer                           | TextField (multi-line), Button | —                                                 | Enter sends, Shift+Enter makes a new line. "Send" is disabled while empty                                                                                  |
| "Ask about this" pre-fill          | —                              | The metric and run from the URL                   | The composer opens with "Tell me about MRR ($17,200, October 2026)" and a context chip the founder can remove                                              |
| Open full page / Close (panel)     | Button (icon)                  | —                                                 | Panel header: "Open full page", "Close". Esc closes the panel                                                                                              |

### What I remember (`/ask/memory`, also a panel from the Ask header)

| Element      | Component from `@stratiq/ui` | Data source                          | Behaviour                                                                                                                                                |
| ------------ | ---------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pause memory | Toggle                       | Company memory setting               | "Pause memory". While paused nothing new is remembered and a Banner says so                                                                              |
| Type tabs    | Tabs                         | Memory type                          | "Decisions", "Plans", "Preferences", "Company facts"                                                                                                     |
| Memory item  | — (card)                     | `memories`: text, type, source, date | The memory in one sentence, and where it came from: "From your message on 12 Nov" or "From a dismissed item on 9 Nov" (links to the message or decision) |
| Edit         | Button → TextField           | —                                    | Edits the wording; logged                                                                                                                                |
| Forget       | Button → confirm dialog      | —                                    | Gone for good after confirmation; logged                                                                                                                 |
| Search       | TextField                    | —                                    | Searches memory text                                                                                                                                     |

## States

| State               | What the founder sees                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Empty chat          | Heading "Ask the AI CFO", line "Answers come from your own numbers, with the sources shown.", and suggested questions                                  |
| Loading             | Skeleton thread; in an answer, "Checking your numbers…" before the text streams                                                                        |
| Can't answer        | "I can't answer that from your numbers yet." followed by what is missing ("Stripe isn't connected, so I have no revenue data.") and a button to fix it |
| Checker failed      | "I couldn't confirm the figures for this answer, so I'm not showing it." with "Try again" and "Ask a different way". No unchecked number is ever shown |
| Outside finance     | "I can only help with your company's finances."                                                                                                        |
| Partial: stale data | Note above the composer: "Your data is from 17 Nov. The last sync failed."                                                                             |
| Limit reached       | "You've reached this month's question limit. It resets on 1 December."                                                                                 |
| Memory empty        | "Nothing remembered yet" · "As you make decisions and tell me your plans, I'll keep them here so you don't have to repeat yourself."                   |
| Memory paused       | Banner: "Memory is paused. I'm not saving anything new." with "Resume"                                                                                 |
| Error               | ErrorState in the thread: "Something went wrong" · "Your question is kept. Try again."                                                                 |

## Copy

| Where                | Text                                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page heading         | "Ask the AI CFO" (name from `AI_CFO_NAME`)                                                                                                                                                                                                       |
| Composer placeholder | "Ask about your numbers…"                                                                                                                                                                                                                        |
| Suggested questions  | "Why did Net Cash Burn go up in October?" · "What is my biggest cost?" · "How long does my cash last?" · "Which customers make up most of my MRR?"                                                                                               |
| Sample answer        | "Net Cash Burn was $36,200 in October, up $2,100 from September. Most of the rise is Cloud & software, up $1,200. Payroll was flat at $31,400. This fits the hiring plan you told me about on 12 Nov: no new hires until January."               |
| Memory page heading  | "What I remember" · line "The decisions, plans and preferences I use in my answers. You can edit or remove any of them."                                                                                                                         |
| Forget confirm       | "Forget this? It is removed for good and I won't use it again." · buttons "Forget" and "Keep"                                                                                                                                                    |
| Memory examples      | Decisions: "Dismissed the duplicate warning for the two $1,240 payments: separate invoices." · Plans: "No new hires until January 2027." · Preferences: "Prefers runway in months, not dates." · Company facts: "Fiscal year starts in January." |
| Feedback note        | "What was wrong with this answer? (optional)"                                                                                                                                                                                                    |

## Mobile notes

- The side panel becomes a full-screen sheet; the full page hides the conversation list behind a "Conversations" button.
- The composer stays fixed above the keyboard; suggested questions scroll sideways.
- Source and memory chips wrap onto several lines; tapping one opens the full-screen drill-down and Back returns to the answer.

## Built in

S11.4 (chat screens, source chips, pre-fill, suggested questions, feedback), S11.3 (number checker states), S12.4 ("What I remember", memory chips), S11.5 (limits, delete conversation).
