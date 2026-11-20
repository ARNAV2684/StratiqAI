# Screen spec · Action required (S2.5.6)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

One list of the things that need the founder, most important first, each in plain English with a way to see the records and a way to say "this is fine" with a reason. Priorities are set by fixed rules, never by the AI. A dismissal is a decision: it is recorded in the Decisions history and remembered by the AI CFO.

## Where it lives

|              | URL                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------ |
| App          | `/actions` · one item: `/actions?item=<id>`                                                |
| Prototype    | `/prototype/actions`                                                                       |
| Entry points | Sidebar (bottom group), the bell in the top bar (count of open items), the preview on Home |

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Action required         Data as of 31 Oct 2026 ... |
|         | [Open (5)] [Dismissed (2)] [Resolved (7)]          |
|         | +--------------------------------------------------+|
|         | | [High]  Last night's Stripe sync failed          ||
|         | |         First seen 19 Nov · [Retry] [View]       ||
|         | +--------------------------------------------------+|
|         | | [Medium] One account may be a bank account       ||
|         | |         First seen 14 Nov · [View records]       ||
|         | |                           [Dismiss with a reason]||
|         | +--------------------------------------------------+|
|         | | [Low]   12% of transactions are uncategorised    ||
|         | +--------------------------------------------------+|
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Items come from the engine's checks (`action_items`); counts and percentages inside messages are values from the run.

| Element               | Component from `@stratiq/ui`   | Data source                                                           | Behaviour                                                                                                     |
| --------------------- | ------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Page header           | PageHeader                     | Latest run                                                            | "Action required" · data as-of line                                                                           |
| Status filter         | Chip ×3 with counts            | `action_items.status`                                                 | "Open", "Dismissed", "Resolved". Open is the default                                                          |
| Item list             | — (list of cards)              | `action_items`, sorted High, Medium, Low, then newest first           | The same problem never appears twice                                                                          |
| Priority              | StatusPill                     | `action_items.priority`                                               | "High" (bad tone), "Medium" (warning tone), "Low" (neutral). The word is always shown, never colour alone     |
| Message               | — with Num                     | Rule's plain-English message with values from the run                 | One sentence saying what happened, then one saying why it matters                                             |
| First seen            | — (muted text)                 | `first_seen`                                                          | "First seen 14 Nov"                                                                                           |
| View records          | Button (secondary)             | Links to the records involved                                         | Opens the drill-down drawer at those rows ([drill-down.md](drill-down.md))                                    |
| Fix action            | Button                         | Depends on the rule                                                   | "Retry sync", "Reconnect", "Confirm it is a bank account", "Add a card". Shown when there is a direct fix     |
| Dismiss with a reason | Button → dialog with TextField | Writes status, reason, who; a decision event (S10) and a memory (S12) | Reason required. High items for a broken connection or failed sync cannot be dismissed; they close when fixed |
| Dismissed entry       | —                              | Reason, who, when                                                     | Shows the reason in quotes and "Reopen"                                                                       |
| Resolved entry        | —                              | Resolved date                                                         | "Fixed itself on 16 Nov when the data changed."                                                               |
| Bell count            | — (in the top bar)             | Count of open items                                                   | Matches the "Open" count                                                                                      |

### Example items (prototype mock data)

| Priority | Message                                                                                         | Actions                          |
| -------- | ----------------------------------------------------------------------------------------------- | -------------------------------- |
| High     | "Last night's Stripe sync failed. Your revenue numbers are as of 17 Nov."                       | Retry sync · View details        |
| Medium   | "One account, 'Mercury Savings', may be a bank account. Confirm it so your cash is complete."   | Confirm · View records · Dismiss |
| Medium   | "Revenue growth was capped at 20% a month. Your raw rate was 31%, lifted by one unusual month." | View records · Dismiss           |
| Medium   | "Two payments of $1,240 to the same vendor, 4 days apart, may be a duplicate."                  | View records · Dismiss           |
| Medium   | "Add a card for your StratiqAI plan."                                                           | Add a card                       |
| Low      | "12% of October's transactions are uncategorised. Totals are right; categories are incomplete." | View records · Dismiss           |

"Possible duplicate" looks within a 10-day window. "Add a card" appears only if the plan step was skipped in onboarding.

## States

| State                         | What the founder sees                                                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Empty (nothing open)          | EmptyState: "Nothing needs you right now" · "We check your data after every sync and list anything that needs a look here." |
| Empty (Dismissed or Resolved) | "Nothing dismissed yet." · "Nothing resolved yet."                                                                          |
| Loading                       | Four item Skeletons                                                                                                         |
| Partial: no sync yet          | "We'll start checking as soon as your books are read."                                                                      |
| Dismiss without a reason      | Field error: "Add a reason. It is saved in your Decisions history."                                                         |
| After dismissing              | Toast: "Dismissed. Saved to Decisions history." with "Undo" (5 seconds)                                                     |
| Error                         | ErrorState: "We couldn't load this list" · "Try again"                                                                      |

## Copy

| Where                   | Text                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page line               | "Things that need a look, most important first."                                                                                                                      |
| Dismiss dialog          | Title "Dismiss this item" · label "Why is this fine?" · help "Your reason is saved with your name, and the AI CFO will remember it." · buttons "Dismiss" and "Cancel" |
| Can't dismiss           | "This one closes by itself when the connection works again."                                                                                                          |
| Priority help (Explain) | "High: your numbers may be wrong or out of date. Medium: worth checking this week. Low: tidy up when you can."                                                        |
| Rule line               | "Priorities are set by fixed rules, not by the AI."                                                                                                                   |

## Mobile notes

- Items are full-width cards; the priority pill and message come first, buttons stack below.
- Filter chips scroll sideways. The dismiss dialog is a full-screen sheet.
- The bell opens this page directly.

## Built in

S13.2.3 (page), S13.2.4 (bell count, Home preview), S13.2.5 (dismissal writes a decision event and a memory), S13.1 (the checks themselves).
