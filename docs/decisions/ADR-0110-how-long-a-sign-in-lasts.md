# ADR-0110 · How long a sign-in lasts

- **Status:** Proposed. Taken as the recommended option during the security sprints (decision D10; Arnav, 15 Dec 2026: "Go with the recommended option which you suggest"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 23 Dec 2026
- **Plan:** security sprint SEC3.D
- **Related:** [ADR-0060](ADR-0060-auth-links-and-sessions.md) (sign-in links and sessions), [ADR-0109](ADR-0109-two-step-required.md) (two-step sign-in)

## Context

A sign-in lasted until someone pressed Sign out. An unattended screen, or a laptop sold with its browser, kept a company's numbers open. The choices were 12 hours at most and 1 hour idle (recommended), 24 and 8 hours (Supabase's examples), or 8 hours and 30 minutes. Supabase can keep such limits itself, but only on a paid plan, and staging is on the free one.

## Decision

- **A sign-in ends after one hour without activity, and after 12 hours at most.** The same for everyone.
- **The app keeps both limits** (`lib/auth/session-limits.ts`), so they work on every plan. The 12 hours count from the time inside the signed token, which a browser can't change. The hour counts from the last activity the server was told of.
- **Activity is a person:** the mouse, the keyboard, a touch. A page refreshing itself is not.
- **An open page signs itself out,** so numbers don't stay on an unattended screen. Being active in one tab keeps the others open.
- **It ends that browser's sign-in only.** Pressing Sign out still ends them all.
- **Production turns Supabase's own limits on as well** ([production.md](../runbooks/production.md)).
- **Removing a CFO ends all their open sign-ins.** If they have other clients, they sign in again.

## Consequences

- People sign in at least once a day, with their code if they have a phone set up.
- The 12 hours are the firm limit. Supabase's own limits are a second layer in production.
- Sign-ins older than the limits end at the next click after this is deployed.
- Tests: `session-limits`, `session`, `proxy`, the sign-out route and `remove-advisor`; `two-step.db.test.ts` proves on a real Supabase Auth that a refresh keeps the time the sign-in began.
