# Emails

Every email StratiqAI sends: when it goes, who sends it, and which template it uses (S3.5.3).
See them all rendered at **`localhost:3000/design/emails`** (example values only).

Decided by Arnav on 23 Nov 2026 (S3 page, the walk section):

- **Look:** "Nova's look": Nova's paper background and colours, the StratiqAI name with a small Nova orb, one blue button.
- **Signed by:** "The StratiqAI team". Nova speaks only about the numbers, later (the morning email, S13).
- **Welcome email:** "After setting a password".
- **Sender for now:** "Test sender for now": Resend's test address, until a real domain is verified.

## The catalogue

| Email                  | When it goes                                                                                                       | To                                      | Sent by                                         | Template                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Invite**             | Our team converts a lead (admin console), or an owner invites a teammate                                           | The invited person                      | Supabase Auth (`inviteUserByEmail`)             | `packages/email/src/templates/invite.tsx` → `supabase/templates/invite.html`                                                                                              |
| **Password reset**     | Someone uses "Forgot password", or re-sends an invite to an existing login                                         | The login's address                     | Supabase Auth                                   | `password-reset.tsx` → `supabase/templates/recovery.html`                                                                                                                 |
| **Added to a company** | An owner or admin invites someone who already has a login (a CFO invited by a client's owner; SEC2.E)              | That person                             | The app (`apps/app/src/lib/invites/send.ts`)    | `added-to-company.tsx`. A plain link to `/accept-invites`, no token: they sign in and accept. If it can't be sent, the invite stays open and the inviter shares that link |
| **Welcome**            | Right after someone sets their password from an invite                                                             | That person                             | The app (`apps/app/src/lib/invites/welcome.ts`) | `welcome.tsx`. The owner gets "what happens next"; a teammate a shorter note                                                                                              |
| **Lead alert**         | The website's early-access form is sent                                                                            | `TEAM_INBOX`                            | The app (`apps/app/src/lib/leads/handle.ts`)    | `lead-alert.tsx`                                                                                                                                                          |
| **Lead thank-you**     | The website's early-access form is sent                                                                            | The person who sent it                  | The app (`apps/app/src/lib/leads/handle.ts`)    | `lead-thank-you.tsx`                                                                                                                                                      |
| **Feedback**           | Someone sends "Send feedback" from the app's top bar (6 Dec 2026)                                                  | `TEAM_INBOX`                            | The app (`apps/app/src/lib/feedback/send.ts`)   | Plain text and HTML in `send.ts`, reply-to the sender                                                                                                                     |
| **Security alert**     | A burst of failed sign-ins, a failed sync, or our team opening a client's numbers (SEC5.E; [alerts.md](alerts.md)) | `SECURITY_ALERTS_TO`, else `TEAM_INBOX` | The `security-alerts` job                       | `security-alert.tsx`. No figures, no client's email address                                                                                                               |
| **Books ready**        | Once, when the first read finishes and no page was open to see it (S6.2.4)                                         | The company's owners                    | The `books-ready-email` job                     | `books-ready.tsx`. No figures in it                                                                                                                                       |
| **Morning email**      | 7 a.m. company time, if anything is new (S13.3.1, S13.3.4)                                                         | Owners and admins                       | The `morning-email` jobs; test inboxes only     | `morning.tsx`. Look approved by Arnav on 3 Dec 2026 (S13.3.2, S13.5.4)                                                                                                    |

A failed email never loses anything: the lead is still saved, and the person still lands in the app. The failure is printed in the server log.

## One frame for all five

All five share `EmailLayout` in `packages/email/src/templates/layout.tsx`. Email apps ignore stylesheets and oklch colours, so Nova's Paper tokens are written there as plain hex.

Supabase Auth sends the invite and the reset itself, from HTML files. Those files are **generated** from the React Email templates:

```
pnpm email:auth-templates
```

Run it after changing `invite.tsx`, `password-reset.tsx` or `layout.tsx`. A test fails if `supabase/templates/*.html` no longer match. The files keep Supabase's placeholders (`{{ .SiteURL }}`, `{{ .TokenHash }}`), and every link goes to the app's `/auth/confirm` page (ADR-0060).

## Where emails go, by place

| Place                       | App emails (welcome, lead alert, thank-you)        | Auth emails (invite, reset)                                  |
| --------------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Arnav's machine, no key     | Printed in the `[app]` log, not sent               | The cloud project's sender (see below)                       |
| Arnav's machine, Resend key | Sent through Resend from `EMAIL_FROM`              | The cloud project's sender (see below)                       |
| CI                          | The throwaway stack's mail catcher (`MAILPIT_URL`) | The same mail catcher, with the templates from `config.toml` |

`pnpm dev` says which one is on when it starts (`[dev] Email …`).

## The test sender (until a domain is verified)

Resend only sends from a domain whose DNS records have been added. Until StratiqAI has one, `.env.local` uses:

```
EMAIL_FROM=StratiqAI <onboarding@resend.dev>
TEAM_INBOX=<the email you log in to Resend with>
```

No quotes: `pnpm dev` passes values through exactly as written. Resend's test address **delivers only to the Resend account's own login email**. Anything to another address fails with a 403 (shown in the `[app]` log), so the lead thank-you to a real founder only works once the domain is verified. The key in `.env.local` is a sending-only key: it can't list or change domains.

**Switching to the real domain later** (needs whoever holds the domain's DNS, probably `stratiqai.ai`, owned by the owner): add the domain in Resend → Domains, add the DNS records Resend shows, wait for "Verified", then change `EMAIL_FROM` (for example `StratiqAI <hello@stratiqai.ai>`) here and in the cloud SMTP settings below. No code change.

## The cloud project: auth emails through Resend (S3.5.2)

The cloud project StratiqAI (`ozwccwjbsytxbxsdtzmx`) sends auth emails with Supabase's built-in sender until this is done: a few per hour, only to the org's team members, and without our templates. Arnav does these steps in the Supabase dashboard (the key is never pasted by Claude or written anywhere but the dashboard and `.env.local`):

1. **Authentication → Emails → SMTP Settings → Enable custom SMTP:**
   - Sender email: `onboarding@resend.dev` (later: the verified domain's address)
   - Sender name: `StratiqAI`
   - Host: `smtp.resend.com` · Port: `465` · Username: `resend`
   - Password: the Resend API key (the same one as `RESEND_API_KEY`)
   - Minimum interval between emails: keep the default.
2. **Authentication → Emails → Templates** (this tab appears once custom SMTP is on):
   - **Invite user:** subject `You're invited to StratiqAI`, body: the whole of `supabase/templates/invite.html`.
   - **Reset password:** subject `Reset your StratiqAI password`, body: the whole of `supabase/templates/recovery.html`.
3. **Authentication → Rate limits:** the email limit rises once custom SMTP is on; 30 per hour is plenty for now.
4. Test it: in the admin console, invite your own Resend login address. The invite should arrive in Nova's look.

After any template change, run `pnpm email:auth-templates` and paste the two files again.
