# The archive: the earlier frontend, kept (S2.1.9)

21 Nov 2026 · S2, portion P5 · Back to [design](../../README.md)

On 20–21 Nov 2026 Nova became the base of the app and the website ([ADR-0035](../../../decisions/ADR-0035-nova-is-the-base-of-the-app.md), [ADR-0036](../../../decisions/ADR-0036-arnav-directs-the-frontend.md)). Arnav's word on what happens to the pieces he didn't keep: **"Archive, delete nothing (Recommended)"** (21 Nov 2026). This page lists every earlier piece, where it now lives, and what still uses it. **Nothing has been deleted.**

## Two archive branches on GitHub

| Branch                   | What it holds                                                                                                                                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `archive/s2-old-look`    | `main` as it was on 21 Nov 2026 (commit `f09e4ea`, after P2 and P3), before anything moved: the earlier tokens and components, the earlier gallery, the earlier rooms and every draft spec, exactly as they were |
| `archive/s2-6-prototype` | The overnight clickable prototype (S2.6, 19 Nov), the same commit as `parked/s2-6-prototype`, which is also kept                                                                                                 |

## Moved into this folder

Drafts written by the overnight run on 19 Nov 2026 and replaced by Nova's screens and Arnav's direction. Their history moves with them (`git log --follow`).

| File                                                     | What it was                                | Replaced by                                                                                                                                             |
| -------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [screens/home.md](screens/home.md)                       | Home                                       | Nova's Command Center                                                                                                                                   |
| [screens/cash-and-runway.md](screens/cash-and-runway.md) | Cash & runway                              | Cash Forecast                                                                                                                                           |
| [screens/revenue.md](screens/revenue.md)                 | Revenue                                    | Nova's Revenue                                                                                                                                          |
| [screens/spending.md](screens/spending.md)               | Spending                                   | Nova's Spending                                                                                                                                         |
| [screens/drill-down.md](screens/drill-down.md)           | The drill-down drawer                      | The trace drawer and source chips ([components.md](../../components.md))                                                                                |
| [screens/scenarios.md](screens/scenarios.md)             | Scenarios                                  | Decision Lab                                                                                                                                            |
| [screens/ask.md](screens/ask.md)                         | Ask                                        | Nova's console and answer card                                                                                                                          |
| [screens/action-required.md](screens/action-required.md) | Action required                            | Alerts                                                                                                                                                  |
| [screens/connections.md](screens/connections.md)         | Connections                                | Nova's Connections                                                                                                                                      |
| [design-system.md](design-system.md)                     | The earlier design system in `packages/ui` | Nova's look in `packages/ui/src/nova` ([components.md](../../components.md), [direction.md](../../direction.md))                                        |
| [ia.md](ia.md)                                           | The drafted sidebar rooms and URL map      | Nova's menu, plus Revenue and Spending (Arnav: "Nova's + Revenue, Spending"); [ADR-0040](../../../decisions/ADR-0040-sidebar-rooms.md) stays as history |
| [vision.md](vision.md)                                   | The vision-session template                | Arnav's words, piece by piece, in [direction.md](../../direction.md)                                                                                    |

**Kept where they were, still current:** [screens/onboarding.md](../../screens/onboarding.md) (rewritten in S2), [screens/settings.md](../../screens/settings.md) and [screens/admin.md](../../screens/admin.md) (what those pages do; Nova's look doesn't change it), [principles.md](../../principles.md), [vocabulary.md](../../vocabulary.md), [keep-vs-renovate.md](../../keep-vs-renovate.md) and the [familiarity study](../../familiarity/).

## Kept in place in the code, because something still uses it

| Piece                                                                             | Where                                                                                    | Still used by                                                                                                                                                                      | Archived when                                                                        |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| The earlier tokens and components (`MetricCard`, `staticColors`, `tokens.css`, …) | `packages/ui/src/*` outside `nova/`                                                      | The website's Product page ("Three things we hold ourselves to"), the social image (`apps/web/src/lib/og.tsx`), the not-yet-redone website pages' colours, and the earlier gallery | P4 finishes redoing the website; then they move to an archive folder on Arnav's word |
| The earlier gallery                                                               | `apps/app/src/app/design/legacy` (`/design/legacy`)                                      | Nothing; kept to compare old and new                                                                                                                                               | With the components above                                                            |
| The earlier rooms (S1.5)                                                          | `apps/app/src/app/(app)/_legacy` (not routed; the old addresses forward to Nova's pages) | Nothing                                                                                                                                                                            | With the components above                                                            |
| The website's earlier example panels                                              | `apps/web/src/components/examples.tsx`                                                   | The Product page's last section                                                                                                                                                    | When P4 redoes that section                                                          |

Nothing here is deleted without Arnav saying so, piece by piece (S02 page, rule "nothing is deleted").
