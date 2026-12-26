# Sign-in, sessions and route guards

How people get in and what keeps them where they belong (S3.2). Back to the [architecture index](README.md). Decisions: [ADR-0060](../decisions/ADR-0060-auth-links-and-sessions.md).

## The pieces

| Piece                            | File                                  | What it does                                                                                          |
| -------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| The person's Supabase client     | `apps/app/src/lib/supabase/server.ts` | Carries the session cookie. Every query runs under row-level security as that person                  |
| The server's own Supabase client | `apps/app/src/lib/supabase/admin.ts`  | Uses the secret key and bypasses row-level security. Behind `server-only`: it can't reach the browser |
| The proxy                        | `apps/app/src/proxy.ts`               | Keeps the session fresh; sends signed-out visitors to the right sign-in page                          |
| Who is asking                    | `apps/app/src/lib/auth/session.ts`    | `getSession`, `requireMember`, `requireOnboardedMember`, `requireStaff`                               |
| Which paths need a login         | `apps/app/src/lib/auth/paths.ts`      | `areaOf`, `safeNext` (a "next" address can only be a path inside the app)                             |
| The actions                      | `apps/app/src/lib/auth/actions.ts`    | Sign in, forgot password, open a link, set password, reset password, ask for a new link               |
| Password rules                   | `apps/app/src/lib/auth/password.ts`   | 10 or more characters, a letter and a number: the same as `supabase/config.toml`                      |
| Sending an invite                | `apps/app/src/lib/invites/send.ts`    | Asks Supabase Auth to invite the address, then records it on the invite row                           |
| Rate limits                      | `apps/app/src/lib/rate-limit.ts`      | An interface with an in-memory limiter: sign-in, password reset, invite re-send, the lead form        |

## Pages

| Path               | Who                     | Notes                                                                                                    |
| ------------------ | ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `/sign-in`         | Clients                 | One message for a wrong email and a wrong password                                                       |
| `/admin/sign-in`   | Staff                   | The same login system; staff land in `/admin`                                                            |
| `/sign-in/code`    | After the password      | The code from the person's phone, only for someone who set one up                                        |
| `/two-step`        | Signed-in people        | Set up the phone, or move to a new one. Clients reach it from Settings, staff from the console's top bar |
| `/forgot-password` | Anyone                  | Always answers the same, whether or not the address has a login                                          |
| `/auth/confirm`    | From an email link      | Shows "Continue". The one-time token is used only when the button is pressed                             |
| `/set-password`    | Invitees                | Live rules checklist. With no session: "This invite link has run out" and "Ask for a new link"           |
| `/reset-password`  | From a reset link       | Same password fields                                                                                     |
| `/auth/sign-out`   | Signed-in people        | POST only                                                                                                |
| `/no-access`       | A login with no company | Their invite ran out or was cancelled                                                                    |
| `/settings/team`   | Members                 | Owners and admins invite members and viewers, and cancel open invites                                    |

## Guards

Two layers, plus the database:

1. **Proxy** (`proxy.ts`): a signed-out visitor asking for the app, onboarding or `/admin` is redirected to `/sign-in` or `/admin/sign-in`, with `?next=` remembering where they were going.
2. **Layouts, on the server:**
   - `(app)/layout.tsx` → `requireOnboardedMember()`: needs a membership and finished onboarding. Mid-onboarding people go to `/onboarding`; staff with no company go to `/admin`.
   - `(onboarding)/layout.tsx` → `requireMember()`; a company that has finished goes to `/home`.
   - `admin/(console)/layout.tsx` → `requireStaff()`: clients are bounced to their own app.
3. **Row-level security** guards the data whatever the pages do.

"Onboarding complete" is one function, `isOnboardingComplete(company)`. In S3 it reads `companies.onboarding_completed_at`; S4 fills that column from the real step rules.

## Two-step sign-in (SEC3.A)

A password, then a 6-digit code from an authenticator app (TOTP). Supabase Auth holds the phone's key and checks the codes; the app stores nothing about them.

- **A password alone is not a sign-in** for someone with a phone set up. `readLogin` (`lib/auth/two-step.ts`) reads the person's phones from Supabase Auth and the `aal` claim from the signed token. Until that claim is `aal2`, `getSession()` is null, so every page, action and API route refuses; `requireUser` sends them to `/sign-in/code`. If it can't tell, it asks for the code.
- **A reset link asks for the code too,** before the new password. A stolen inbox isn't enough.
- **Turning it on** needs a code from the new phone; **turning it off** needs one from the current phone.
- Codes are limited to 10 tries in 10 minutes per person, on top of Supabase's own limit.
- **Who must have it (SEC3.B, [ADR-0115](../decisions/ADR-0115-two-step-for-every-role.md)):** everyone who belongs to a company, whatever their role, and active StratiqAI staff, once the switch `private.security_settings.two_step_required` is on. Until they set up a phone they are not signed in anywhere; every sign-in takes them to `/two-step` and then on to where they were going. The first time, that is: choose a password, set up the phone, then onboarding or the app. Someone who must have it can move to a new phone but never turn it off. The database answers who must (`two_step_required()`), so the app and the rules can't disagree.
- **The database holds it too** ([ADR-0109](../decisions/ADR-0109-two-step-required.md)): a restrictive policy, `two_step`, on every table in `public`, and on every new table by itself. A sign-in that still owes a step reads and writes nothing, whatever a page or route forgot.
- Code: `lib/auth/two-step.ts`, `two-step-actions.ts`, `components/two-step/`. The screens side by side, with no login: `/design/two-step`.

**A lost phone (SEC3.C):** a staff admin or support member resets it from the client's page in the admin console, with a reason, after checking who is asking ([lost-phone.md](../runbooks/lost-phone.md)). The audit entry is written first; then every sign-in the person has is ended (`end_sign_ins`, server only, because Supabase leaves them open), and the phone comes off. There are no recovery codes: Supabase's are still experimental.

## How long a sign-in lasts (SEC3.D)

One hour without activity, 12 hours at most ([ADR-0110](../decisions/ADR-0110-how-long-a-sign-in-lasts.md)). The rules are in `lib/auth/session-limits.ts`.

- **The open page** (`components/auth/idle-sign-out.tsx`, in every signed-in layout) watches for the mouse, the keyboard and touch. It tells the server at most once a minute (`POST /api/active`, which sets the `sq_active` cookie with the server's time) and signs its browser out after an hour. Tabs share the last activity.
- **The proxy** ends a sign-in that is over, at Supabase and in the browser, and sends the person to sign in with `ended=1`, which shows why. `getSession` checks the same rule again.
- **Background refreshes are not activity:** only `/api/active` moves the mark.
- **Removing a CFO** ends their open sign-ins (`end_sign_ins`), only when the database really removed them.

## After signing in

`landingPathFor(session)`: staff → `/admin`; a member whose company has finished onboarding → `/home`; a member mid-onboarding → `/onboarding`; a login with no company → `/no-access`.

## What is logged

Sign-in, a failed sign-in (`auth.sign_in_failed`: a keyed hash of the email, the app or the staff page, and Supabase's reason), a wrong code after a right password (`auth.two_step_failed`), a password accepted while the code is still owed, two-step turned on or off, sign-out, a link opened, a password set or reset, and a reset requested are written to the audit log (`auth.*` actions) with the person and where the request came from. Passwords and email addresses are never logged. The hash is keyed with the server's own secret, so the same address always gives the same mark but nobody can find an address from it; changing that secret starts new marks. Tries stopped by the rate limit are not written, so a flood can't fill the log (SEC3.E).

## Tests

- Unit: `password.test.ts`, `paths.test.ts`, `rate-limit.test.ts`, `two-step.test.ts`, `two-step-actions.test.ts`, `session.test.ts`, `session-limits.test.ts`, `sign-in-failed.test.ts`, `landing.test.ts`, `proxy.test.ts`, and `two-step/page.test.tsx` (what the page offers).
- Two-step on a real Supabase Auth: `two-step.db.test.ts`, CI only (`pnpm --filter @stratiq/app test:two-step`). It works out the codes itself, as a phone would, and proves that a password alone can't change the password or touch the phone.
- Session limits and failed sign-ins on a real Supabase Auth and database: `session-limits.db.test.ts`, CI only, in the same command. Two made-up people go through the app's own code: a normal sign-in, five wrong passwords, an idle hour, 12 hours, and a removed CFO.
- Every role, with two-step required, on a real Supabase: section 9 of `roles.db.test.ts`, CI only (`pnpm --filter @stratiq/app test:roles`): stopped at the next click, set-up, an invited member and viewer, a new owner, signing in again, and a lost phone.
- Database: `supabase/tests/database/0005_accept_invites.test.sql`, `0032_two_step_required.test.sql`.
- End to end: `e2e/app-auth.spec.ts` (guards, both sign-ins, invite a teammate, set password, expired link, forgot and reset password), reading emails from the local mail catcher. **Two of its tests are marked to fix** (Arnav, 27 Nov 2026; issue #410): the founder's walk through every room and the teammate invite (with the password reset) run out of time on CI, so they are skipped until fixed. The guards, the wrong password, the staff sign-in and Nova's intro still run; the invite and set-password road is also covered by `e2e/s3-founder-journey.spec.ts`. The password reset has no browser test until #410 is fixed..
