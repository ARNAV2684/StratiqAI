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

| Path               | Who                     | Notes                                                                                          |
| ------------------ | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `/sign-in`         | Clients                 | One message for a wrong email and a wrong password                                             |
| `/admin/sign-in`   | Staff                   | The same login system; staff land in `/admin`                                                  |
| `/forgot-password` | Anyone                  | Always answers the same, whether or not the address has a login                                |
| `/auth/confirm`    | From an email link      | Shows "Continue". The one-time token is used only when the button is pressed                   |
| `/set-password`    | Invitees                | Live rules checklist. With no session: "This invite link has run out" and "Ask for a new link" |
| `/reset-password`  | From a reset link       | Same password fields                                                                           |
| `/auth/sign-out`   | Signed-in people        | POST only                                                                                      |
| `/no-access`       | A login with no company | Their invite ran out or was cancelled                                                          |
| `/settings/team`   | Members                 | Owners and admins invite members and viewers, and cancel open invites                          |

## Guards

Two layers, plus the database:

1. **Proxy** (`proxy.ts`): a signed-out visitor asking for the app, onboarding or `/admin` is redirected to `/sign-in` or `/admin/sign-in`, with `?next=` remembering where they were going.
2. **Layouts, on the server:**
   - `(app)/layout.tsx` → `requireOnboardedMember()`: needs a membership and finished onboarding. Mid-onboarding people go to `/onboarding`; staff with no company go to `/admin`.
   - `(onboarding)/layout.tsx` → `requireMember()`; a company that has finished goes to `/home`.
   - `admin/(console)/layout.tsx` → `requireStaff()`: clients are bounced to their own app.
3. **Row-level security** guards the data whatever the pages do.

"Onboarding complete" is one function, `isOnboardingComplete(company)`. In S3 it reads `companies.onboarding_completed_at`; S4 fills that column from the real step rules.

## After signing in

`landingPathFor(session)`: staff → `/admin`; a member whose company has finished onboarding → `/home`; a member mid-onboarding → `/onboarding`; a login with no company → `/no-access`.

## What is logged

Sign-in, sign-out, a link opened, a password set or reset, and a reset requested are written to the audit log (`auth.*` actions) with the person and where the request came from. Passwords and email addresses are never logged.

## Tests

- Unit: `password.test.ts`, `paths.test.ts`, `rate-limit.test.ts`.
- Database: `supabase/tests/database/0005_accept_invites.test.sql`.
- End to end: `e2e/app-auth.spec.ts` (guards, both sign-ins, invite a teammate, set password, expired link, forgot and reset password), reading emails from the local mail catcher. **Two of its tests are marked to fix** (Arnav, 27 Nov 2026; issue #410): the founder's walk through every room and the teammate invite (with the password reset) run out of time on CI, so they are skipped until fixed. The guards, the wrong password, the staff sign-in and Nova's intro still run; the invite and set-password road is also covered by `e2e/s3-founder-journey.spec.ts`. The password reset has no browser test until #410 is fixed..
