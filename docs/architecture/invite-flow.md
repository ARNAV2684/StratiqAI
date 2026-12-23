# The invite flow

How a website visitor becomes a signed-in client (S3.6.3), and which email goes when. Roles: [`../security/roles.md`](../security/roles.md). Emails: [`../runbooks/emails.md`](../runbooks/emails.md). Sign-in links and sessions: [ADR-0060](../decisions/ADR-0060-auth-links-and-sessions.md). The whole road is one CI test: `e2e/s3-founder-journey.spec.ts`.

## In plain words

1. A founder fills in the early-access form on the website. The lead is saved; our team gets an alert, and the founder gets a thank-you.
2. Our team talks to them. In the admin console, staff (admin or sales) press **Convert and send invite**: one step creates the company, marks the lead won and creates the founder's invite as owner.
3. Supabase emails the founder an invite link. It works once, for 24 hours; the invite itself stays open for 7 days, and the founder can ask for a fresh link.
4. The founder opens the link, presses **Continue** (so an inbox's link scanner can't use it up), chooses their own password, and is signed in. Nobody at StratiqAI ever sees or sets it.
5. Their invite becomes a membership, the welcome email goes out, and they land on onboarding (S4) until it's finished, then in the app.

Someone who never used the form: on **Leads**, staff (admin or sales) press **Add client**, type the company, the person and their email, and press **Add client and send invite**. It keeps them as a lead and converts it at once, so steps 3 to 5 are the same. If the email already belongs to a company or our team, nothing is kept.

An owner or admin invites teammates the same way, from **Settings → Team**, as a member or viewer. Only the owner invites an Advisor (CFO).

Someone who already has a login in another company gets a "sign in and accept" email instead. Nothing is joined until they press **Accept** on `/accept-invites`, which they also see after signing in while an invite is waiting ([roles](../security/roles.md#the-owner-approves-the-cfo)).

## Step by step

```mermaid
sequenceDiagram
  autonumber
  actor F as Founder
  participant W as Website (apps/web)
  participant A as App server (apps/app)
  participant DB as Supabase database
  participant Auth as Supabase Auth
  participant R as Resend
  actor S as Staff (admin or sales)

  F->>W: Early-access form
  W->>A: POST /api/leads (signed forward)
  A->>DB: insert lead (checks: honeypot, timing, rate limit)
  A->>R: Lead alert → team inbox
  A->>R: Thank-you → founder
  S->>A: Admin console: Convert and send invite
  A->>DB: convert_lead_to_client(): company + owner invite + lead won, all or nothing
  A->>Auth: inviteUserByEmail(founder, redirect /set-password)
  Auth->>F: Invite email (our template, through Resend SMTP)
  F->>A: Opens link → /auth/confirm → presses Continue
  A->>Auth: verifyOtp(token) → session cookie
  F->>A: Chooses a password on /set-password
  A->>Auth: updateUser(password)
  A->>DB: accept_invites_for(user): invite → membership (owner)
  A->>R: Welcome → founder ("what happens next")
  A->>F: Lands on /onboarding (or the app once onboarding is done)
```

## What can go wrong, and what happens

| Situation                                                | What happens                                                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| An email fails to send                                   | Nothing is lost: the lead is saved, the person still signs in. The failure is in the server log             |
| The invite link has run out (24 hours) or was used       | `/set-password` shows "This invite link has run out" with **Ask for a new link**                            |
| The invite itself is older than 7 days                   | It is marked expired, not accepted. Staff re-send it from the admin console (Invites)                       |
| The address already has a login in a company             | Conversion is refused (one company per login)                                                               |
| The address has a login but no company yet               | A password-reset link is sent instead, so they get back to choosing a password                              |
| Two companies invited the same new person                | They join both when they choose their password (ADR-0106)                                                   |
| The address already works in another company (Team page) | They get the "sign in and accept" email. If it can't be sent, the inviter copies the link from Open invites |

## Where the code is

| Step                      | Code                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| The form's backend        | `apps/app/src/app/api/leads/route.ts`, `apps/app/src/lib/leads/handle.ts`                            |
| Convert and send invite   | `apps/app/src/app/admin/(console)/actions.ts`, `supabase/migrations/20261119132811_convert_lead.sql` |
| Sending an invite         | `apps/app/src/lib/invites/send.ts`                                                                   |
| The link and the password | `apps/app/src/lib/auth/actions.ts` (`confirmLinkAction`, `setPasswordAction`)                        |
| Invite → membership       | `supabase/migrations/20261119131815_accept_invites.sql`                                              |
| The welcome email         | `apps/app/src/lib/invites/welcome.ts`                                                                |
| Where people land         | `apps/app/src/lib/auth/session.ts` (`landingPathFor`)                                                |
