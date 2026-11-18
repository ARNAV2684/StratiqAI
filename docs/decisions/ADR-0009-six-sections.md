# ADR-0009 · Six sections plus the main session

- **Plan ID:** L8
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

One builder works with several Claude sessions. Without clear lanes, sessions would step on each other's files and decisions.

## Decision

The work is split into six sections plus a main session:

- §1 Main website
- §2 Client app experience
- §3 Accounts, admin and billing
- §4 Data in
- §5 Engine
- §6 AI CFO and memory (the hero)
- M Main session: decisions, architecture, reviews and merges, owner questions, docs index

## Why

- Each section has a clear owner and a clear area of work.
- Sections can run side by side without blocking each other.
- One place (the main session) decides and merges, so the product stays consistent.

## Consequences

- Each section runs as its own Claude session per sprint and works only on its own blocks.
- GitHub labels follow the sections (§1–§6).
- Pull requests are reviewed and merged in the main session.
