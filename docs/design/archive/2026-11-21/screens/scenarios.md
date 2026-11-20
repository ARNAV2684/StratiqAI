# Screen spec · Scenarios and Decisions history (S2.5.4)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

Let a founder see the range of futures the model draws from their own history (Base, Best, Worst), try their own "what if" (Custom) and watch the chart change, save it with a reason, and look back at every change: who made it, when and why. The page is built on "right now" next to "if I do this". A Custom scenario shows on this chart only; it never changes a card, the three fixed scenarios or an AI CFO answer about current numbers.

## Where it lives

|                        | URL                                                                 |
| ---------------------- | ------------------------------------------------------------------- |
| Scenarios              | `/scenarios` · prototype `/prototype/scenarios`                     |
| A saved Custom version | `/scenarios?version=<id>`                                           |
| Decisions history      | `/scenarios/decisions` · prototype `/prototype/scenarios/decisions` |

**Prototype note:** in the prototype the Custom maths is a client-side toy on mock data, labelled "prototype only". In the build it is an engine trial run in memory (S10.2.1); the screen still never calculates.

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Scenarios   [Scenarios | Decisions history]        |
|         | [Base: Nov 2027] [Best: Aug 2028] [Worst: May 2027]|
|         | +- Cash projection --------------------------------+|
|         | | Base, Best/Worst band, Custom (dashed)           ||
|         | +--------------------------------------------------+|
|         | +- Right now -----------+ +- If I do this ---------+|
|         | | Revenue growth  4.1%  | | Revenue growth [==o--] ||
|         | | Expense growth  1.8%  | | Expense growth [=o---] ||
|         | | Caps      20% / 10%   | | Caps      [20%] [10%]  ||
|         | | Runs out   Nov 2027   | | Runs out   Mar 2028    ||
|         | +-----------------------+ | [Reset] [Save with a   ||
|         |                           |          reason]       ||
|         |                           +------------------------+|
|         | +- Saved versions ---------------------------------+|
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Base, Best and Worst come from the latest saved run; the Custom series comes from an engine trial run.

### Scenarios page

| Element                 | Component from `@stratiq/ui`                | Data source                                                                                      | Behaviour                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page header with tabs   | PageHeader, Tabs                            | Latest run                                                                                       | Tabs "Scenarios" and "Decisions history". Data as-of line                                                                                                                                                                                                                                                                      |
| Base, Best, Worst cards | Grid of 3 MetricCard, Num, Explain          | **Projected Cash Runway** for Base, Best, Worst; the growth rates each uses                      | Read-only, marked with a lock and "Calculated from your history". Each has a one-line explanation (see Copy). **When Best or Worst takes a rate from the full-history window, the card says so in plain English**, e.g. "Best assumes your early growth pace continues: revenue +18.4% a month" (Arnav, 19 Nov 2026; ADR-0054) |
| Cash projection         | ForecastChart                               | Base line, Best/Worst band (latest run); Custom series (trial run)                               | Custom is a dashed line in its own colour with the legend entry "Custom scenario". Zero line and lower-confidence shading as on Home                                                                                                                                                                                           |
| Chart-only rule         | Banner (inline, info)                       | Static                                                                                           | Always visible above the editor once anything is changed                                                                                                                                                                                                                                                                       |
| "Right now" column      | — (list), Num                               | Base inputs from the run: revenue growth, expense growth, caps, projected runway, lowest balance | Read-only                                                                                                                                                                                                                                                                                                                      |
| "If I do this" column   | Slider ×2, TextField ×2 (caps), Num         | Trial run result                                                                                 | Revenue growth and Expense growth sliders (−20% to +20% a month, step 0.1); caps for months 1–12 and 13–24. The result lines (runs out, months gained or lost, lowest balance) update as the founder drags                                                                                                                     |
| Capped flag             | StatusPill + text                           | Trial run                                                                                        | "Capped at 20% (you entered 26%)" when an input exceeds the cap                                                                                                                                                                                                                                                                |
| Reset                   | Button (secondary)                          | —                                                                                                | Returns the editor to Base values and removes the dashed line                                                                                                                                                                                                                                                                  |
| Save with a reason      | Button → dialog with TextField (multi-line) | Creates an assumptions version and a saved engine run (S10.2.2)                                  | Reason is required. Toast: "Saved. Custom scenario version 3."                                                                                                                                                                                                                                                                 |
| Saved versions          | DataTable                                   | `assumption_sets`                                                                                | Version, saved by, date, reason, revenue growth, expense growth, caps, runs out. Row click loads it on the chart                                                                                                                                                                                                               |
| Compare two versions    | Checkbox on rows + Button                   | Two versions' runs                                                                               | "Compare" shows both as dashed lines and a two-column table of inputs and results, with the difference from Base                                                                                                                                                                                                               |

### Decisions history

| Element      | Component from `@stratiq/ui`          | Data source       | Behaviour                                                                     |
| ------------ | ------------------------------------- | ----------------- | ----------------------------------------------------------------------------- |
| Timeline     | — (list grouped by month), StatusPill | `decision_events` | Each entry: what changed, who, when, and the reason in the person's own words |
| Filter chips | Chip                                  | Event type        | "All", "Assumptions", "Dismissals", "Confirmations"                           |
| Search       | TextField                             | —                 | Searches reasons and names                                                    |
| Entry link   | Button (text)                         | —                 | "View scenario" (assumption change), "View records" (dismissal, confirmation) |
| Export       | Button                                | —                 | "Export CSV"                                                                  |

## States

| State                              | What the founder sees                                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty (no run yet)                 | EmptyState: "Scenarios need your first numbers" · "They appear as soon as your books are read."                                             |
| Empty (no saved versions)          | Under "Saved versions": "Nothing saved yet. Try the sliders, then save with a reason."                                                      |
| Empty (no decisions)               | "No decisions yet" · "When you save a scenario, dismiss an item or confirm a bank account, it is recorded here with your reason."           |
| Loading                            | Three card Skeletons, a chart Skeleton; the editor is disabled until the run loads                                                          |
| Trial run in progress              | The dashed line fades slightly and the result lines show a small "Updating…"; inputs stay usable                                            |
| Partial: under 6 months of history | Banner: "Base, Best and Worst are built on only 4 months of history. Treat them as lower confidence."                                       |
| Partial: Best and Worst equal Base | Note: "Your three history windows give the same growth rates, so the range is narrow."                                                      |
| Save without a reason              | Field error: "Add a reason so you remember why."                                                                                            |
| Error                              | ErrorState: "We couldn't load your scenarios" · "Try again". Trial-run failure: Toast "We couldn't update the chart. Your inputs are kept." |

## Copy

| Where                      | Text                                                                                                                                                                                                                                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base                       | "Base: what happens if things continue as they have. Built from your own history and refreshed after every sync."                                                                                                                                                                                          |
| Best                       | "Best: the most favourable growth from your last 3 months, last 6 months and full history: the highest revenue growth and the lowest spending growth."                                                                                                                                                     |
| Worst                      | "Worst: the least favourable of the same three: the lowest revenue growth and the highest spending growth."                                                                                                                                                                                                |
| Caps note                  | "Growth is capped at 20% a month for months 1–12 and 10% a month for months 13–24, up or down."                                                                                                                                                                                                            |
| Locked note                | "You can't edit Base, Best or Worst. They always come from your data."                                                                                                                                                                                                                                     |
| Column headings            | "Right now" · "If I do this"                                                                                                                                                                                                                                                                               |
| Chart-only rule            | "Custom scenario, not your base forecast. It shows on this chart only."                                                                                                                                                                                                                                    |
| Result line                | "Cash would run out in March 2028: 4 months later than Base."                                                                                                                                                                                                                                              |
| Save dialog                | Title "Save this scenario" · label "Why are you making this change?" · buttons "Save" and "Cancel"                                                                                                                                                                                                         |
| Prototype label            | "Prototype only: this chart uses toy maths on mock data."                                                                                                                                                                                                                                                  |
| Decisions entry (examples) | "Priya changed revenue growth from 4.1% to 6.0% · 12 Nov 2026 · 'Two enterprise deals closing in December.'" · "Sam dismissed 'Possible duplicate: two $1,240 payments' · 9 Nov 2026 · 'Two separate invoices from the same vendor.'" · "Priya confirmed 'Mercury Savings' is a bank account · 3 Nov 2026" |

## Mobile notes

- One column: the three cards (stacked), chart, "Right now", "If I do this", saved versions.
- Sliders are full width with the value shown above the thumb; each also has a number field for exact entry.
- "Compare" is limited to two versions shown as a stacked table.
- Decisions history is a single list; filter chips scroll sideways.

## Built in

S10.3 (scenario screens), S10.2 (trial run and save), S10.4 (Decisions history), S10.5 (tests that Custom never changes anything else).
