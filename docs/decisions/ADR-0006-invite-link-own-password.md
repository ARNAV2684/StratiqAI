# ADR-0006 · Invite link; the client sets their own password

- **Plan ID:** L5
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

After the team closes a deal, the founder needs a way into the app. The choices were open sign-up, a password created by staff, or an invite.

## Decision

The team sends an invite link. The founder opens it and sets their own password.

## Why

- Staff never know or handle a client's password.
- Only people the team has invited can get in.

## Consequences

- Invites are created in the admin console (S3).
- The invite email goes through the email adapter (see [ADR-0026](ADR-0026-email-provider.md)); locally it lands in the mail catcher.
- Invites and password changes are written to the audit log, like every other change.
- There is no public sign-up page.
