# Nova's components: what each is, where the idea came from, and the honest-state rules

Back to the [design index](README.md) · direction: [direction.md](direction.md) · the run they read: [saved-run-contract.md](../engine/saved-run-contract.md)

S2.6.21, written 21 Nov 2026. Every component lives in `@stratiq/ui/nova` (`packages/ui/src/nova/`) and shows values from a saved run; none calculates (import walls rule 4). Codes like "Nume 06" name a screenshot in the competitor study (`docs/plan/research/competitor-screens/README.md`). How each looks is Arnav's to redirect (E03).

## From Nova (ported, S2.2)

| Component                                                                   | File         | Notes                                                                                                                                                                                  |
| --------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel, Label, StatusChip, CountUp, MathReveal, Segmented, Modal, PageHeader | `ui.tsx`     | Nova's base pieces; "Trace to source" is a callback                                                                                                                                    |
| RunwayChart, MiniProjection, RunwayWaterfall, Sparkline                     | `charts.tsx` | Draw run values only. The runway chart labels Base/Best/Worst at the line ends, marks the cash-out month, and can draw the "3 months of runway" line and a dashed Custom line (S2.6.8) |
| ModeToggle, MODE_SCRIPT                                                     | `mode.tsx`   | Paper first, Graphite one click away (Arnav, 21 Nov)                                                                                                                                   |
| NovaOrb, OrbStill, NovaCompanion, useNova, usePageBriefing                  | `companion/` | The blue orb (Arnav, 21 Nov: "The blue orb"); three.js loads after the page; the voice switch starts off (S2.8.7)                                                                      |

## From the competitor study (S2.6, S2.8)

| Component                                                                                          | Block            | Idea from                                                       |
| -------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------- |
| FreshnessChip, HonestNote, HonestBadge, WithheldState, SyncingState, NothingNeedsYou               | S2.6.1           | Nume 06, Digits 04, Puzzle 04, cfo.ai                           |
| MetricTile                                                                                         | S2.6.2           | Puzzle 04, cfo.ai 02, Zeni                                      |
| TrustLine                                                                                          | S2.6.3           | Billow, Nova                                                    |
| SourceChip, TraceDrawer                                                                            | S2.6.4           | Digits 02                                                       |
| InsightCard                                                                                        | S2.6.5           | Digits 04                                                       |
| LandedList                                                                                         | S2.6.6           | Nume 05                                                         |
| StatementTable                                                                                     | S2.6.7           | Nume 06, QuickBooks ("feels like home")                         |
| "AI and cloud spend" panel (Spending)                                                              | S2.6.9           | The teardown's bet 1                                            |
| Answer card, clarifying question, empty state, "Numbers as of" header, ask-only line (the console) | S2.6.10–S2.6.14  | Nume 02/04, Puzzle 02/03, cfo.ai 02, Fuelfinance 01/02, Zeni 05 |
| Decision Lab layout and hire input                                                                 | S2.6.15, S2.6.22 | cfo.ai 02, Nova                                                 |
| ActionCard, ExceptionHeader                                                                        | S2.6.16          | Hey Finance 02, Fuelfinance 03, Billow                          |
| MemoryCard                                                                                         | S2.6.17          | Zeni 03–04                                                      |
| TrackRecordPanel                                                                                   | S2.6.18          | StratiqAI's own edge                                            |
| ArrivesLater, AskNovaPill                                                                          | S2.8, S2.6.13    | Arnav, 21 Nov: "the features too, even if it is a placeholder"  |

## The honest-state rules

1. **Final** figures need no mark.
2. **Open month:** the figure is in italics, with "This month isn't closed yet, so these figures may change."
3. **Estimated:** an "Estimated" badge, used for forecast months 13–24 (L13) and short history (L14).
4. **Withheld:** the figure is not shown; "Withheld: I can't confirm this number yet, because…" says why.
5. **Not enough history:** said plainly instead of a guess.
6. **Syncing:** shown while the books are read.
7. **Nothing needs you today:** said when Action required is empty, so silence never looks like a fault.
8. **Arrives later:** a dashed box with "Arrives later: <sprint>". It never pretends to work, and the website never claims it (E19).

The state of each figure comes from the run (S8.8.3), never from the screen.
