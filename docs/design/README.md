# Design

Vision, principles, familiarity study, design system and screen specs.

Back to the [docs index](../README.md).

> **Since 21 Nov 2026, Nova is the base ([direction.md](direction.md), ADR-0035, ADR-0036).** The pages below are the earlier drafts, kept until Arnav decides (S2.1.9).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens (`packages/ui/src/tokens.css`), so the whole app can be restyled quickly.

## Contents

| Page                                                   | What it holds                                                                                                                     | Block          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| [`/design`](../../apps/app/src/app/design/page.tsx)    | Nova's gallery: tokens, type, modes, base pieces and charts on the practice run (S2.2.2). The earlier gallery is `/design/legacy` | S2.2.2         |
| [components.md](components.md)                         | Nova's components, where each idea came from, and the honest-state rules (S2.6.21)                                                | S2.6.21        |
| [direction.md](direction.md)                           | **Arnav's words on each frontend piece, quoted (S2.1, since 21 Nov 2026). This comes first**                                      | S2.1           |
| [vision.md](vision.md)                                 | Arnav's frontend vision. **Blocked:** a template with the questions to ask him                                                    | S2.1.1         |
| [principles.md](principles.md)                         | The design principles and the AI CFO's name and voice                                                                             | S2.1.2, S2.1.3 |
| [familiarity/stripe.md](familiarity/stripe.md)         | What founders know from Stripe, pattern by pattern (in words; screenshots to follow)                                              | S2.2.1         |
| [familiarity/quickbooks.md](familiarity/quickbooks.md) | What founders know from QuickBooks Online (to verify in the sandbox)                                                              | S2.2.2         |
| [vocabulary.md](vocabulary.md)                         | Founder words → our metric names → one plain-English line each                                                                    | S2.2.3         |
| [keep-vs-renovate.md](keep-vs-renovate.md)             | What we keep, what we change, what we leave out, and the "never copy" list                                                        | S2.2.4         |
| [ia.md](ia.md)                                         | Sidebar rooms, top bar, page inventory and URL map, navigation, mobile, onboarding flow, admin console map                        | S2.3.2–S2.3.5  |
| [ADR-0040](../decisions/ADR-0040-sidebar-rooms.md)     | The decision on the sidebar rooms                                                                                                 | S2.3.1         |
| [design-system.md](design-system.md)                   | The design system in packages/ui: rules, tokens, components, how to restyle, the accessibility pass. Gallery at /design           | S2.4           |

## Screen specs

**Drafts, not frozen.** They are frozen only in S2.6.3, after Arnav's vision session and the first-look test. Each spec gives the purpose, layout, every element with its data source, the states, the copy and mobile notes.

| Spec                                                     | Screens                                                | Block  |
| -------------------------------------------------------- | ------------------------------------------------------ | ------ |
| [screens/onboarding.md](screens/onboarding.md)           | The 8 onboarding steps, with skipped and error states  | S2.5.1 |
| [screens/home.md](screens/home.md)                       | Home                                                   | S2.5.2 |
| [screens/cash-and-runway.md](screens/cash-and-runway.md) | Cash & runway                                          | S2.5.3 |
| [screens/revenue.md](screens/revenue.md)                 | Revenue                                                | S2.5.3 |
| [screens/spending.md](screens/spending.md)               | Spending                                               | S2.5.3 |
| [screens/drill-down.md](screens/drill-down.md)           | The drill-down drawer and full table                   | S2.5.3 |
| [screens/scenarios.md](screens/scenarios.md)             | Scenarios and Decisions history                        | S2.5.4 |
| [screens/ask.md](screens/ask.md)                         | Ask (AI CFO): full page, side panel, "What I remember" | S2.5.5 |
| [screens/action-required.md](screens/action-required.md) | Action required                                        | S2.5.6 |
| [screens/connections.md](screens/connections.md)         | Connections                                            | S2.5.6 |
| [screens/settings.md](screens/settings.md)               | Settings: company, team, billing, notifications        | S2.5.6 |
| [screens/admin.md](screens/admin.md)                     | Admin console                                          | S2.5.7 |

## What the app shows today

The room pages in `apps/app/src/app/(app)/` are placeholders ("arrives in S9"), and the app shell there is a hand-built stand-in. **They are not the design.** The real shell and rooms are built from `packages/ui` in S2.6 (prototype) and S9 (real numbers). The design system in `packages/ui`, with its gallery at `/design`, is the base that Arnav's vision restyles through the tokens.

> **20 Nov 2026: the frontend reset.** S2 is rewritten as "The frontend, Nova-based, directed by Arnav" ([plan copy](../plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md)). Nova is the base of the app ([ADR-0035](../decisions/ADR-0035-nova-is-the-base-of-the-app.md)); Arnav directs every frontend piece and nothing on this page is deleted until he decides ([ADR-0036](../decisions/ADR-0036-arnav-directs-the-frontend.md)); the AI CFO is called Nova ([ADR-0037](../decisions/ADR-0037-the-ai-cfo-is-called-nova.md)). The section above and the table below describe the state before the reset, kept as history. The new S2 decides what happens to each piece.

## Status after stabilization ST2 (19 Nov 2026)

| Block                              | State         | Arnav's answer                                                                                            |
| ---------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------- |
| S2.1.1 Vision session              | Open          | Later, as a dedicated session with sketches, before S9                                                    |
| S2.1.2 Principles                  | Open          | Keep [principles.md](principles.md) as the working draft                                                  |
| S2.1.3 AI CFO name                 | Open          | Keep "AI CFO" as a placeholder; decide later ([ADR-0029](../decisions/ADR-0029-ai-cfo-name-and-voice.md)) |
| S2.2.1 Stripe walkthrough          | Open          | Needs screenshots                                                                                         |
| S2.2.2 QuickBooks walkthrough      | Blocked       | Needs the Intuit sandbox (owner)                                                                          |
| S2.3.1 Sidebar rooms               | Draft         | Keep as a draft until the vision session ([ADR-0040](../decisions/ADR-0040-sidebar-rooms.md))             |
| S2.4 Design system                 | Merged (#361) | The base for the vision                                                                                   |
| S2.5 Screen specs                  | Drafts        | Reopened; frozen only in S2.6.3                                                                           |
| S2.6 Prototype and first-look test | Not started   | The overnight prototype waits on `parked/s2-6-prototype`                                                  |
