# ADR-0002 · Build from scratch

- **Plan ID:** L1
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

Earlier vendors left a repo (`stratiqai-app`), a Supabase project, a Vercel project, an Auth0 tenant and proof-of-concept sites. They were built around a different flow, and we did not design them.

## Decision

V1 is built from scratch. The earlier vendors' work is reference only and is never touched: no edits, no deploys over it, no migrations, no deletions.

## Why

- A clean start is faster than untangling work we did not design.
- Leaving the old systems alone means nothing we do can break them or lose their data.
- It keeps a clear line between what we own and what we only read.

## Consequences

- We may read the old repo, the POC and the Lucid field map for ideas, and nothing more.
- New accounts and projects are created for V1 (see [ADR-0011](ADR-0011-supabase-vercel-local-first.md)).
- Local ports and containers used by the old proof of concept are left running and are never reused.
- Auth0 is not used; logins move to Supabase Auth.
