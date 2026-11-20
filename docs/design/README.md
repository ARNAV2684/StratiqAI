# Design

Vision, principles, familiarity study, design system and screen specs.

Back to the [docs index](../README.md).

> **Since 21 Nov 2026, Nova is the base ([direction.md](direction.md), ADR-0035, ADR-0036).** The pages below are the earlier drafts, kept until Arnav decides (S2.1.9).

> **21 Nov 2026 (S2.1.9, P5):** the drafts Nova replaced (nine screen specs, the old design system, the sidebar-rooms map and the vision template) moved to [`archive/2026-11-21/`](archive/2026-11-21/README.md), with an index of every old piece and where it now lives. Nothing was deleted (Arnav: "Archive, delete nothing (Recommended)").

## Contents

| Page                                                   | What it holds                                                                                                                     | Block          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| [`/design`](../../apps/app/src/app/design/page.tsx)    | Nova's gallery: tokens, type, modes, base pieces and charts on the practice run (S2.2.2). The earlier gallery is `/design/legacy` | S2.2.2         |
| [components.md](components.md)                         | Nova's components, where each idea came from, and the honest-state rules (S2.6.21)                                                | S2.6.21        |
| [direction.md](direction.md)                           | **Arnav's words on each frontend piece, quoted (S2.1, since 21 Nov 2026). This comes first**                                      | S2.1           |
| [principles.md](principles.md)                         | The design principles and the AI CFO's name and voice                                                                             | S2.1.2, S2.1.3 |
| [familiarity/stripe.md](familiarity/stripe.md)         | What founders know from Stripe, pattern by pattern (in words; screenshots to follow)                                              | S2.2.1         |
| [familiarity/quickbooks.md](familiarity/quickbooks.md) | What founders know from QuickBooks Online (to verify in the sandbox)                                                              | S2.2.2         |
| [vocabulary.md](vocabulary.md)                         | Founder words → our metric names → one plain-English line each                                                                    | S2.2.3         |
| [keep-vs-renovate.md](keep-vs-renovate.md)             | What we keep, what we change, what we leave out, and the "never copy" list                                                        | S2.2.4         |
| [ADR-0040](../decisions/ADR-0040-sidebar-rooms.md)     | The decision on the sidebar rooms                                                                                                 | S2.3.1         |

## Screen specs

The app's screens are Nova's, built in S2 on the practice run; what each shows is in [components.md](components.md) and the screens themselves (`/design/app/*`). The specs still here cover what Nova's screens don't replace: onboarding (rewritten in S2), Settings and the admin console. The replaced drafts are in the [archive](archive/2026-11-21/README.md).

| Spec                                           | Screens                                               | Block  |
| ---------------------------------------------- | ----------------------------------------------------- | ------ |
| [screens/onboarding.md](screens/onboarding.md) | The 8 onboarding steps, with skipped and error states | S2.5.1 |
| [screens/settings.md](screens/settings.md)     | Settings: company, team, billing, notifications       | S2.5.6 |
| [screens/admin.md](screens/admin.md)           | Admin console                                         | S2.5.7 |

## What the app shows today

Since S2 (21 Nov 2026) the app is Nova's: the shell, the ten screens, Wake and Boot, on the practice run until S9 brings real numbers. Nova's look lives in `packages/ui/src/nova`, with its gallery at `/design`. The earlier rooms wait in `apps/app/src/app/(app)/_legacy` (not routed) and the earlier gallery at `/design/legacy`; see the [archive index](archive/2026-11-21/README.md).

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
