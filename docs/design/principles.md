# Design principles

Back to the [design index](README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

Block: S2.1.2. These principles decide every screen in V1. When two ideas compete, the earlier principle wins.

Related decisions: [ADR-0010 · Feels like home](../decisions/ADR-0010-feels-like-home.md), [ADR-0019 · UI building blocks](../decisions/ADR-0019-ui-building-blocks.md), [ADR-0029 · AI CFO name and voice](../decisions/ADR-0029-ai-cfo-name-and-voice.md).

## The five principles

### 1. Feels like home

**What it means.** Founders have lived in Stripe and QuickBooks for years. The app is their old home, renovated. It has a left sidebar, a top search, metric cards with one date range and a "Compare to previous period" switch, the metric names they already know, and lists with search, filter chips and export. It is far simpler than QuickBooks. We borrow patterns and words. We never borrow colours, logos, fonts or exact screens.

**How we check it.**

- The first-look test: a founder finds cash, runway and MRR unaided, in under 10 seconds each ([first-look-test.md](first-look-test.md)).
- Every pattern on a screen appears in the [keep vs renovate table](keep-vs-renovate.md).
- Every metric name on a screen appears in the [vocabulary](vocabulary.md), spelled the same way.

### 2. Plain English first, the term second, the maths on request

**What it means.** Each number leads with one plain sentence ("Money in the bank today"). The technical name follows ("Available Cash"). The formula, with this month's figures, opens only when the founder asks for it ("Show the maths"). This is the "Explain" pattern, and every metric uses it.

**How we check it.**

- Every metric card has a plain-English line from the vocabulary.
- No screen shows a formula before the founder asks.
- A reader with no finance training can say what each card means.

### 3. Forward-looking first

**What it means.** The headline is **projected runway**: the month projected cash first reaches zero. Current runway (cash ÷ the 6-month average Net Cash Burn) sits beside it, clearly labelled, as a reference. Home leads with what is coming, then what happened. The forecast shows a range (Base with a Best/Worst band), lower confidence for months 13–24, and the zero line.

**How we check it.**

- Projected runway is the first runway number on Home and on Cash & runway.
- Current runway never appears alone, and is never labelled just "runway".
- If cash does not run out within 24 months, the screen says "More than 24 months" and shows the lowest projected balance. It never invents a date.

### 4. A daily reason to visit

**What it means.** Something is new every morning. Home opens with a "since yesterday" brief of what changed. The Action required preview shows the top items. Every page shows how fresh the data is: "Data as of … · Last synced …".

**How we check it.**

- Home shows the brief, the action preview and the data age without scrolling on a laptop.
- The bell in the top bar shows the count of open Action required items.
- We track founders who come back without an email nudge (S9.5.5).

### 5. Calm and fast

**What it means.** Few colours, generous space, no decoration that carries no meaning. Colour signals state (good, warning, bad), never mood. Pages load quickly with 24 months of data. Motion is short and can be switched off by the system's "reduce motion" setting. Loading shows a skeleton of the real layout, not a spinner.

**How we check it.**

- Good, warning and bad colours are used only for state.
- Every page has empty, loading, partial-data and error states.
- The performance budget in S9.5.4 is met.

## Rules that follow

| Rule                           | What it means on screen                                                                                                            | How we check it                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Numbers come from one place    | Every number comes from a saved engine run. Components receive finished values and only format them. They never calculate a metric | `packages/ui` has formatting helpers only (`format.ts`); code review rejects maths in components |
| Every number drills down       | A click on any number opens the drill-down drawer with the rows behind it, with search, filter chips and CSV export                | Each card in the prototype opens the drawer                                                      |
| One date range                 | One date range in the top bar drives every card on the page, with one "Compare to previous period" switch                          | No card has its own date picker                                                                  |
| Privacy toggle                 | "Hide numbers" blurs every number at once, for screen sharing                                                                      | The Playwright test checks the blur                                                              |
| Every visual choice is a token | Colours, type, spacing, radius, elevation and motion live in `packages/ui/src/tokens.css`. Components hold no raw colour values    | Restyling the app means editing one file                                                         |
| Accessible                     | WCAG AA contrast, full keyboard use, visible focus rings, a label on every control                                                 | Automated axe check on the gallery and on Home                                                   |
| The phone works                | Every screen is usable at phone width. The sidebar becomes a drawer                                                                | Prototype checked at 390px wide                                                                  |
| The two Stripes never mix      | Paying for StratiqAI (billing) and connecting the founder's own Stripe (data) are separate screens with different words            | Reviewed in the onboarding and Settings specs                                                    |

## AI CFO name

- The product says **"AI CFO"**. No screen, email or prompt hard-codes another name such as "Nova".
- The name is one config value: `AI_CFO_NAME` in `packages/ui/src/brand.ts`. The product name is `PRODUCT_NAME` in the same file. Changing the name is a one-line change.
- Arnav decides the final name and persona ([ADR-0029](../decisions/ADR-0029-ai-cfo-name-and-voice.md)). Voice (speaking and listening) comes after V1.

### How the AI CFO speaks

- **Plain.** Short sentences, everyday words, the technical term second.
- **Specific.** It answers with the founder's own figures, months and customers, not general advice.
- **Sourced.** Every number carries a source chip that opens the rows behind it, and the answer says "Data as of …".
- **Never invents a number.** It explains numbers from the saved engine run. It does not produce new ones.
- **Honest about gaps.** When it does not know, or the data is missing or out of date, it says so and says what would fix it.
