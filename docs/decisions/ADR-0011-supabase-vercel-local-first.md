# ADR-0011 · Supabase for data and auth, Vercel for hosting, local first

- **Plan ID:** L10
- **Status:** Accepted
- **Refined by Arnav, 19 Nov 2026** (after stabilization ST7; as recorded in `CLAUDE.md` and in lesson E07, not word for word): local means local **code**, not a local database. The code runs on his machine; the database is the cloud project `StratiqAI`, which he can see in his Supabase account. His Docker is not used for the database; the Supabase stack in Docker runs only in CI. Noted here on 20 Nov 2026 (the S1 briefing, flaw F3).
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

- ~~Local development uses the Supabase CLI's stack in Docker; no cloud account is needed to build.~~ Since 19 Nov 2026: local development uses the cloud project `StratiqAI`; the Docker stack is CI's throwaway database for the database and browser tests.
- The Supabase project `StratiqAI` (us-west-2) is staging; production gets its own project later.
- Tables only ever arrive through migrations in the repo, never by hand in the dashboard.
- Vercel functions run in Portland (`pdx1`), next to the database.
- Nothing is deployed until S15.
