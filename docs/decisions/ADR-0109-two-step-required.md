# ADR-0109 · Two-step sign-in is required, and the database checks it too

- **Status:** Proposed. Taken as the recommended option during the security sprints (decision D9; Arnav, 15 Dec 2026: "Go with the recommended option which you suggest"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 23 Dec 2026
- **Plan:** security sprint SEC3.B
- **Amended by:** [ADR-0115](ADR-0115-two-step-for-every-role.md), 24 Dec 2026: members and viewers need it too.
- **Related:** [ADR-0060](ADR-0060-auth-links-and-sessions.md) (sign-in links and sessions), [ADR-0107](ADR-0107-advisor-role.md) (the advisor role)

## Context

SEC3.A gave people two-step sign-in by choice, so a stolen password is still enough for anyone who hasn't set it up. The two choices were: the app checks, and the database checks as well (recommended); or the app alone.

## Decision

- **Required for** owners, admins, advisors (CFO) and active StratiqAI staff. Someone with one of those roles in any company needs it for everything they do. Members and viewers choose (until ADR-0115).
- **The app** treats a sign-in that still owes a step as signed out, in one place (`getSession`), and takes the person to the step.
- **The database** has one restrictive policy, `two_step`, on every table in `public`, not only the ones with a company's numbers: nothing needs an exception, so there is no list to keep. New tables get it by themselves.
- **A phone that is set up always counts.** The requirement itself is behind a switch, `private.security_settings.two_step_required`, which starts off in every database and can be turned off at once.

## Consequences

- Turning the switch on locks nobody out: the next click takes them to the set-up page. It comes after the app version that knows it is deployed ([production.md](../runbooks/production.md)).
- The server's own key and the jobs don't pass through these rules. SEC4 looks at those.
- A sign-in made before a phone was taken off stops working at once for people who must have one.
- Tests: `supabase/tests/database/0032_two_step_required.test.sql`; the app's `two-step`, `session` and `landing` tests; `two-step.db.test.ts` on a real Supabase Auth in CI.
