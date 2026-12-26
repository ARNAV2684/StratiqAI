# ADR-0115 · Two-step sign-in is required of every role

- **Status:** Proposed. Built on Arnav's instruction of 24 Dec 2026: "Mfa is easy part we just need to switch on it and make mfa mandatory for members and viewers also". It becomes Accepted only on his word in chat, quoted here.
- **Date:** 24 Dec 2026
- **Amends:** [ADR-0109](ADR-0109-two-step-required.md) (who must have it). Its other parts stand.
- **Related:** [ADR-0060](ADR-0060-auth-links-and-sessions.md) (sign-in links and sessions), [ADR-0110](ADR-0110-how-long-a-sign-in-lasts.md) (how long a sign-in lasts)

## Context

ADR-0109 required a phone code of owners, admins, advisors (CFO) and StratiqAI staff, and left members and viewers to choose. But every role reads the same company numbers, so one member's stolen password still opened them. The founder asked for two-step sign-in to be a required part of joining.

## Decision

- **Everyone who belongs to a company needs it, whatever their role,** and so do active StratiqAI staff.
- **The rule names no role.** It asks "do you belong to any company?", so a role added later is covered without anyone remembering.
- **The first time:** open the invite, choose a password, set up the phone, then onboarding or the app.
- **Nobody who must have it can go without.** The two-step page lets them move to a new phone, never turn it off.
- **The switch stays as it was:** off in every new database, turned on by hand ([production.md](../runbooks/production.md)).

## Consequences

- When the switch goes on, every person without a phone set up is stopped at the set-up page on their next click, and then goes on to where they were going. A login shared by several people has one phone, so shared logins stop working well: each person needs their own.
- Someone with a login and no company yet, such as a CFO with an invite waiting, isn't asked until they join. They can read nothing before that.
- More people can lose a phone, so the lost-phone reset ([lost-phone.md](../runbooks/lost-phone.md)) will be used for members and viewers too. It never depended on the role.
- One more database change, a function body (`20261224145143_two_step_every_role.sql`). No table, screen or type changes.
- Tests: `0032_two_step_required.test.sql` covers all five company roles and staff; `roles.db.test.ts` walks each role through it on a real Supabase in CI, from the invite to a lost phone; the two-step page's own test checks what it offers.
