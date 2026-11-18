# ADR-0011 · Supabase for data and auth, Vercel for hosting, local first

- **Plan ID:** L10
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

V1 needs a database, logins, hosting and a safe order in which to bring them up. Arnav chose Supabase and has Vercel access.

## Decision

Supabase holds the data and the logins (Postgres, Auth, row-level security, pgvector, Vault). Vercel hosts the app and the website. Everything is built and proven on Arnav's machine first, then on staging (S15), then in production (S16).

## Why

- One place for data, logins and memory search means fewer moving parts.
- Vercel gives a preview per pull request.
- Local first means nothing half-built touches shared or real systems.

## Consequences

- Local development uses the Supabase CLI's stack in Docker; no cloud account is needed to build.
- The Supabase project `StratiqAI` (us-west-2) is staging; production gets its own project later.
- Tables only ever arrive through migrations in the repo, never by hand in the dashboard.
- Vercel functions run in Portland (`pdx1`), next to the database.
- Nothing is deployed until S15.
