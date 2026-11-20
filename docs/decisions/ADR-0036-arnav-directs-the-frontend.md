# ADR-0036 · Arnav directs the frontend, and nothing is deleted

- **Plan ID:** L16
- **Status:** Accepted by Arnav, 20 Nov 2026 (the frontend reset)
- **Arnav, 20 Nov 2026** (master plan, "Frontend reset"): "**The frontend built so far is redone, under Arnav's direction.** Arnav didn't like the frontend built during the overnight run and stabilization: the website (`apps/web`), the app's look and component set (`packages/ui`, `/design`), the draft screen specs and the parked prototype. **Nothing is deleted.** All of it stays where it is until Arnav has opened each piece and said what happens to it. He directs every piece himself and gives it his own touch (L16)." And L16: "Everything built so far (website, app look and components, screen specs, prototype, admin console screens) is kept, not deleted, until Arnav opens each piece and decides: keep, change, replace with Nova, or retire. He gives every piece his own touch."
- **Date:** 20 Nov 2026
- **Decide by / confirmed in:** Recorded in S0 (the walk's setup, S0.3.1 and S0.6). Applied in S2 and every frontend sprint after it.

## Context

The overnight run (19 Nov) and stabilization built a whole frontend:

- the website (`apps/web`, W1 and W2);
- the app's look and component set (`packages/ui`, with its gallery at `/design`);
- the draft screen specs (`docs/design/screens/`);
- the admin console screens (S3.4);
- a clickable prototype on `parked/s2-6-prototype`.

Stabilization took these as working baselines for Arnav to review (ST2, ST6). He reviewed them and didn't like them. The look had been treated as a technical task (lesson E03), and a baseline came close to being treated as his approval (E04).

## Decision

1. **Arnav directs every frontend piece himself:** the app's screens, onboarding, the admin console and the website.
2. **Nothing built so far is deleted.** Each piece stays where it is until Arnav opens it and decides: keep, change, replace with Nova, or retire.
3. **How a frontend piece is built:** the session shows it running locally, waits for Arnav's direction, builds exactly what he said, then shows it again. It never decides a look alone.

## Why

- The frontend is what founders see. Arnav wants his own touch on every piece.
- Keeping everything until he decides means nothing he might want back is lost.

## Consequences

- The frontend sprints are S2, S4's screens, S9, S10's screens, S11's chat, S12's memory page, and the website (W1 and W2 reopen inside S2.4).
- The ST2 and ST6 working baselines (the website pages, the screen specs, the prototype) are no longer stand-ins for Arnav's approval of the look. [ADR-0040](ADR-0040-sidebar-rooms.md) (sidebar rooms) and the design principles stay drafts.
- A piece is retired only after Arnav says so. His words are quoted in that sprint's briefing before anything is removed: since 21 Nov 2026 the walk section at the end of the sprint's page (`master-plan\sprints\`); before that `master-plan\briefings\Sx.md`.
- [`CLAUDE.md`](../../CLAUDE.md) lists the pieces that are kept.

## Follow-ups

- S2.1: Arnav opens each piece and decides what happens to it.
