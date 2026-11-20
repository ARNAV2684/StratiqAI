# ADR-0013 · The Nova frontend is a reference only; the app gets a new design

- **Plan ID:** L12
- **Status:** Superseded by [ADR-0035](ADR-0035-nova-is-the-base-of-the-app.md) (L15) on 20 Nov 2026. Accepted on 18 Nov 2026; kept as history.
- **Arnav, 20 Nov 2026:** Nova is the base of the app. It is his own work, not the earlier vendors', so this decision is replaced (see ADR-0035).
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

An earlier frontend, known as Nova, exists as a version-1 look for the product. The customer flow and the "feels like home" rule were set on 18 Nov, and the app is being rebuilt around them.

## Decision

The Nova frontend is a version-1 reference only. The app gets a new design.

## Why

- The design rule in [ADR-0010](ADR-0010-feels-like-home.md) asks for a layout founders already know, which is a different starting point.
- Starting fresh fits the from-scratch rule in [ADR-0002](ADR-0002-build-from-scratch.md).

## Consequences

- S2 designs the app from the start: vision, principles, design system and screen specs.
- Nova screens can be looked at for ideas only.
- The Lucid field map is out of date on the Nova screens.
- Whether the AI CFO keeps the name "Nova" is a separate question (see [ADR-0029](ADR-0029-ai-cfo-name-and-voice.md)).
