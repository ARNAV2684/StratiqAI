# ADR-0005 · One app with one login; the website is separate

- **Plan ID:** L4
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

Onboarding and the dashboard could have been two products with a hand-off between them. The public website has a different job: tell the story and collect leads.

## Decision

Onboarding and the dashboard are one app with one login. The main website is a separate site.

## Why

- A founder should never log in twice or be passed between systems.
- One app means one session, one set of permissions and one design system.
- The website has no logged-in area, so keeping it apart keeps it simple.

## Consequences

- `apps/app` holds login, onboarding, the dashboard, the admin console and the API routes.
- `apps/web` holds the website (see [ADR-0018](ADR-0018-website-in-code.md)).
- The two share `packages/ui` but deploy separately, on separate addresses (see [ADR-0031](ADR-0031-domains.md)).
- The website's only link into the app's data is the lead form.
