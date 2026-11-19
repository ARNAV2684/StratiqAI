# ADR-0016 · Monorepo tooling: pnpm workspaces + Turborepo

- **Plan ID:** DEC-02
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0

## Context

The app, the website and the shared packages (design system, database types, connectors, billing, engine, AI, jobs) live in one repo. They need a way to share code and to build and test together.

## Decision

The repo uses pnpm workspaces for packages and Turborepo to run builds, tests and lint across them.

## Why

- One repo for the app, the website and the shared packages is the plan's recommendation.
- pnpm is already installed on the build laptop.
- Turborepo runs tasks across packages and skips work that has not changed.

## Consequences

- Layout is `apps/*` and `packages/*`, as in the plan.
- One command at the root starts the whole product locally (S1).
- The `supabase` CLI is a dev dependency of the repo, with its install script allowed in pnpm's settings.
