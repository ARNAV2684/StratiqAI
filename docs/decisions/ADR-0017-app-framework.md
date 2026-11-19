# ADR-0017 · App framework: Next.js App Router + TypeScript + Tailwind

- **Plan ID:** DEC-03
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0

## Context

The client app holds login, onboarding, the dashboard, the admin console and the API routes. It needs one framework that covers screens and server code and deploys to Vercel.

## Decision

The client app is built with Next.js (App Router), TypeScript and Tailwind CSS.

## Why

- One app covers onboarding, the dashboard, the admin console and the API routes.
- It deploys to Vercel, which is the chosen host ([ADR-0011](ADR-0011-supabase-vercel-local-first.md)).

## Consequences

- `apps/app` is laid out as (auth), (onboarding), (app), admin and `api/`.
- Long work (nightly syncs, 24-month backfills) is too long for one web request; it goes to the job runner (see [ADR-0020](ADR-0020-background-jobs-inngest.md)).
- The engine stays pure TypeScript with no I/O in `packages/engine`, so it does not depend on Next.js.
- Locally the app runs on port 3000.
