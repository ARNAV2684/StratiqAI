# ADR-0060 · How sign-in, invite links and sessions work

- **Plan ID:** S3.2
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST3). First drafted by the overnight run, which marked it provisional.
- **Arnav, 19 Nov 2026:** accepted as written. On point 8 he chose: the person who clicked the invite joins without an extra screen, but only if their login has no company yet; invites for a second company are refused. Migration `20261119132754_st3_security_fixes.sql` makes the database enforce it.
- **Point 8 superseded** by [ADR-0106](ADR-0106-several-companies-per-login.md) (Proposed, 15 Dec 2026): a login may belong to several companies.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S3

## Context

The plan fixes the outline: Supabase Auth with email and password, an invite link, the client sets their own password ([ADR-0006](ADR-0006-invite-link-own-password.md)). The details were open: who sends the invite email, how the link becomes a session, how long links last, and how database functions with elevated rights are reached.

## Decision

1. **Supabase Auth sends the invite and reset emails**, from our own templates in `supabase/templates/`. The server calls `auth.admin.inviteUserByEmail`. Every other email goes through the email adapter.
2. **Links carry a one-time token to `/auth/confirm`**, and the session is created on the server. Nothing sensitive sits in the address after a `#`.
3. **The link is used only when the person presses "Continue"** on `/auth/confirm`, not when it is opened. Email scanners that follow links can't use it up.
4. **A link works once and for 24 hours** (the most Supabase allows). **An invite stays open for 7 days**: inside that time the invitee can ask for a fresh link themselves; after it, the sender re-sends.
5. **Memberships are created only when an invite is accepted**, by a database function, never by an insert from the browser.
6. **No `SECURITY DEFINER` function in `public` is callable by a signed-in person.** Functions that need elevated rights (`accept_invites_for`, `open_break_glass`, `close_break_glass`, `audit_event`) are callable by the service role only and take the acting person as an argument. The server calls them after it has verified the session.
7. **Route guards have two layers.** The proxy does a fast signed-in check and keeps the session fresh. Each layout then checks the role on the server. Row-level security guards the data whatever the pages do.
8. **A login belongs to one company in V1.** Inviting an address that already has a login with another company is refused with a plain message.

## Why

- Point 3 costs the invitee one click and removes the most common reason invite links "don't work".
- Point 6 follows Supabase's security advisor, and keeps every privileged step behind a server-side role check.
- Point 8 keeps V1 simple; nothing in the data model prevents several memberships later.

## Consequences

- The cloud project needs the same auth settings: sign-ups off, link lifetime 24 hours, the two email templates (see `docs/runbooks/emails.md` from S3.5).
- Email links are built from the Supabase site URL, so that setting must be the app's address in each environment.
- A person who opens an invite and never sets a password gets a reset link when the invite is re-sent, because their login already exists.

## Follow-ups

- Two-factor sign-in for staff before production (S15).
- Several companies per login, if a client asks for it.
