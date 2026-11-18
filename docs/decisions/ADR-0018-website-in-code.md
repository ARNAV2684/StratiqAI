# ADR-0018 · Main website rebuilt in code, in the same repo

- **Plan ID:** DEC-04
- **Status:** Provisional: decided autonomously 19–20 Nov; Arnav to confirm.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** W1 (block W1.2.1)

## Context

The current site at stratiqai.ai is on Framer. The choice was to redesign it in Framer or rebuild it in code next to the app.

## Decision

The main website is rebuilt in code, in this repo, as `apps/web` (Next.js).

## Why

- It shares the design system in `packages/ui` with the app.
- The early-access and contact forms can write straight into Supabase, so leads reach the admin console.
- Website copy and code are reviewed and documented in one place.

## Consequences

- `apps/web` is a separate app from `apps/app` (see [ADR-0005](ADR-0005-one-app-one-login.md)); locally it runs on port 3001.
- The Framer site stays live until the new site launches in W3, then it is retired with links and SEO kept intact.
- Launch needs the owner for DNS (see [ADR-0031](ADR-0031-domains.md)).

## Follow-ups

- Arnav to confirm in W1 before the site build starts in W2.
