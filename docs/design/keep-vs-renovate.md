# Keep vs renovate

Back to the [design index](README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

Block: S2.2.4. What we keep from Stripe and QuickBooks, what we renovate, and what we leave out. It follows the two walkthroughs: [Stripe](familiarity/stripe.md) and [QuickBooks](familiarity/quickbooks.md).

The rule ([ADR-0010](../decisions/ADR-0010-feels-like-home.md)): borrow structure and words, never branding.

## The table

| Pattern                      | Keep (structure and words)                                            | Renovate (what we change, and why)                                                                                                         | Leave out                                                                                        |
| ---------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Left sidebar                 | A left sidebar with the main places, settings at the bottom           | Six rooms named after founder questions (Home, Cash & runway, Revenue, Spending, Scenarios, Ask), because a short list is found faster     | Pinned shortcuts, nested menus                                                                   |
| Top search                   | One search box at the top, opened with Ctrl/⌘K                        | It also finds metrics and takes questions for the AI CFO, because founders search for answers, not only records                            | Advanced search syntax                                                                           |
| Metric cards                 | A grid of cards: name, value, small chart, "More details"             | Each card leads with a plain-English line and adds "Show the maths" and "Ask about this", because the number alone does not explain itself | Customisable card layouts                                                                        |
| Date range + compare         | One date range for the page and a "Compare to previous period" switch | Complete calendar months only, and the choice is kept in the URL so a link keeps the view                                                  | Per-widget date pickers, custom day ranges                                                       |
| Metric names                 | MRR, ARR, churn, profit and loss, expenses by category, vendors       | Four burns with exact names, and projected runway as the headline, because "burn" and "runway" each hide two numbers                       | Plain "Net Burn", plain "Runway"                                                                 |
| Lists                        | Search, filter chips, export, pagination, status pills                | One table component everywhere, so every list behaves the same                                                                             | Bulk actions, saved views                                                                        |
| Drill-down                   | A click on any number opens the rows behind it                        | A drawer, not a new page, so the founder keeps their place                                                                                 | A detail page per record                                                                         |
| Privacy toggle               | One switch that hides amounts                                         | It blurs every number in the whole app, not only the dashboard, because screen sharing happens on any page                                 | —                                                                                                |
| Sandbox banner               | A banner across the top when the data is not real                     | Reads "Practice company · test data"                                                                                                       | The word "sandbox"                                                                               |
| "+ New" / "+" create button  | —                                                                     | —                                                                                                                                          | Left out in V1: founders do not create records here. Their data comes from Stripe and QuickBooks |
| Reports centre               | Report names founders know (profit and loss)                          | Replaced by rooms: each room answers its questions directly                                                                                | The report catalogue and report builder                                                          |
| Billing overview tabs        | The headline order: MRR, MRR growth, ARR                              | Collapsed into one Revenue room with sections for subscribers and churn                                                                    | Usage, Trials and Collections tabs                                                               |
| Help, notifications, profile | Top right of the top bar                                              | The bell counts open Action required items                                                                                                 | —                                                                                                |
| Bank feed "For review"       | A list of things that need attention                                  | Becomes Action required, with High, Medium and Low set by fixed rules                                                                      | Categorising transactions for the founder                                                        |
| Dashboard widgets            | Profit and loss; expenses by category; bank accounts                  | Bars instead of a donut for categories; bank accounts sit behind the cash number                                                           | Invoices widget                                                                                  |

## What is new, with no equivalent in either tool

- Projected runway as the headline, with a Best/Worst band and confidence shading.
- The "since yesterday" brief on Home.
- Scenarios with a Custom editor ("right now" next to "if I do this").
- The AI CFO, as a room (Ask) and a side panel, with source chips and "What I remember".
- Decisions history: who changed what, when and why.

## Never copy

- **Colours.** Not Stripe's blurple and indigo gradient look. Not the Intuit and QuickBooks green.
- **Logos and wordmarks.** None of theirs, anywhere, including in connection lists (we write the names in plain text).
- **Fonts.** Neither company's typefaces.
- **Icons and illustrations.** None of their icon sets, empty-state drawings or product imagery.
- **Exact screens.** No screen laid out pixel for pixel like one of theirs. We borrow the pattern, not the picture.
- **Marketing copy.** None of their slogans, onboarding text or help text.

### The one later exception

Intuit's brand rules require its official **"Connect to QuickBooks"** button on the connect step. That button will be used exactly as Intuit supplies it, once Intuit access exists. Until then `ConnectButton` renders a neutral button and carries a clear TODO.

## How we check

- Every pattern on a screen spec in `screens/` can be found in the table above.
- A reviewer checks each new component against the "Never copy" list.
- The first-look test ([first-look-test.md](first-look-test.md)) tells us whether what we kept is enough to feel like home.
