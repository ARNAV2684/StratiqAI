# ADR-0019 · UI building blocks: Tailwind + Radix/shadcn-style primitives

- **Plan ID:** DEC-05
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0

## Context

The app needs buttons, menus, dialogs, tables and charts that are accessible and look like one product. We do not want a heavy ready-made kit that makes the app look like everyone else's.

## Decision

The UI is built with Tailwind and Radix/shadcn-style primitives, under our own design system in `packages/ui`.

## Why

- The primitives give accessible building blocks.
- The look stays our own, which the "feels like home" rule needs ([ADR-0010](ADR-0010-feels-like-home.md)).
- The app and the website share the same components.

## Consequences

- `packages/ui` holds the tokens, components and charts.
- Apps import components from `packages/ui`, not from the primitive libraries directly.
- The design system itself is designed in S2.
