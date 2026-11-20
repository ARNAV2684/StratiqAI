# ADR-0040 · Sidebar rooms

- **Plan ID:** S2.3.1
- **Status:** Provisional: kept by Arnav as a draft on 19 Nov 2026 (stabilization ST2); final after his vision session.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S2 (block S2.3.1). Arnav confirms in the vision session (S2.1.1).

## Context

The app needs a fixed set of places in its left sidebar. Founders know the sidebars of Stripe and QuickBooks ([ADR-0010](ADR-0010-feels-like-home.md)). The plan proposed a list of rooms; S1 already built placeholder routes for them.

## Decision

- The sidebar has six rooms, in this order: **Home, Cash & runway, Revenue, Spending, Scenarios, Ask**.
- At the bottom of the sidebar: **Action required, Connections, Settings**.

## Why

- It maps to what founders already know: Revenue is the Stripe side, Spending is the QuickBooks side, and Home is the overview both tools open on.
- Forward-looking comes first: Cash & runway sits directly under Home.
- Six rooms at most keeps the app far simpler than QuickBooks.
- Ask is a room, so the AI CFO has a home, and it is also a side panel on every other room.

## Consequences

- The URL map lives in [`docs/design/ia.md`](../design/archive/2026-11-21/ia.md).
- The routes `/home`, `/cash`, `/revenue`, `/spending`, `/scenarios`, `/ask`, `/actions`, `/connections` and `/settings` already exist as placeholders and keep their paths.
- Decisions history lives under Scenarios (`/scenarios/decisions`).
- "What I remember" lives under Ask (`/ask/memory`).
- The admin console is separate, at `/admin`, with its own look.

## Follow-ups

- Arnav confirms or changes the rooms and their names in the vision session ([`docs/design/vision.md`](../design/archive/2026-11-21/vision.md)).
- The first-look test (S2.6.2) checks that founders find cash, runway and MRR with these rooms.
