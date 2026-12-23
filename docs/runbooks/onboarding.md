# Onboarding

How a new client gets from the invite to their own numbers. Screens: [`../design/screens/onboarding.md`](../design/screens/onboarding.md). How they got invited: [`../architecture/invite-flow.md`](../architecture/invite-flow.md).

**Where it stands (23 Dec 2026):** S4 is built in five parts, one pull request each, merged in order. Parts A to D are built; part E, the walk on beta, comes after they are merged.

| Part | What                                                                                     | State   |
| ---- | ---------------------------------------------------------------------------------------- | ------- |
| A    | Saved steps, their rules, progress in the admin console                                  | Built   |
| B    | Welcome and company details                                                              | Built   |
| C    | QuickBooks and Stripe connected for real, inside onboarding                              | Built   |
| D    | Live progress while the books are read; the first look, with the forecast's track record | Built   |
| E    | The whole path walked on beta with a new test company                                    | Not yet |

## The steps

| #   | Step               | Required?                          | Saved as                                                  |
| --- | ------------------ | ---------------------------------- | --------------------------------------------------------- |
| 1   | Set password       | Yes                                | Supabase Auth (S3)                                        |
| 2   | Welcome            | Yes                                | `welcome_seen_at`                                         |
| 3   | Company details    | Yes                                | `details_saved_at`; the details go on `companies`         |
| 4   | QuickBooks         | Yes (no skip; leave and come back) | `quickbooks_status`: `connected`, `failed`, `cancelled`   |
| 5   | Stripe             | No ("I don't use Stripe")          | `stripe_status`: also `skipped`                           |
| 6   | Reading your books | Yes (safe to leave; see below)     | `first_sync_status` and its times                         |
| 7   | First look         | Yes                                | `first_look_at`, then `companies.onboarding_completed_at` |

- The **plan and card** step of the original design is left out until billing (S4.3) is built. It will bring its own columns.
- One row per company in `onboarding_progress`, made by a trigger when the company is created. Members and staff read it, **only the server writes it**, and every change is in the audit log.
- Staff read this table, so nothing financial is ever stored in it.
- **Leaving while the books are read:** when the numbers are saved, the `books-ready-email` job waits 2 minutes. If no open page has marked the read finished by then, the job marks it itself and emails the company's owners "Your books are ready", once ([emails.md](emails.md)). Nobody gets it while a source is unread or disconnected, or before the Stripe step is answered.
- It records how onboarding went. Whether QuickBooks or Stripe is connected today is in `connections`; the first load's counts are in `sync_runs`.
- Resuming lands on the first step that is neither done nor skipped, and a later step can't be opened early. The rules and their tests: `apps/app/src/lib/onboarding/steps.ts`.

## The admin console

- **Clients list:** under "Onboarding in progress", the step, for example "Step 4 of 7 · QuickBooks (needs a retry)".
- **Client page:** every step and its state.

## When a step gets stuck

- **Connecting:** the founder comes back to the same step with the reason. Nothing is saved as connected until the provider has said yes. What each reason means: [`quickbooks.md`](quickbooks.md) and [`stripe-app.md`](stripe-app.md).
- **Reading:** the page asks every three seconds and works the state out from `sync_runs`, `connections` and the engine's runs (`apps/app/src/lib/onboarding/reading.ts`). The jobs don't know about onboarding; the saved step is brought up to date whenever someone opens the page.
  - A sync that hasn't begun after 3 minutes, or numbers that aren't saved 10 minutes after the last source was read, count as failed and offer "Try again". It asks for new work only when the server itself sees a failure.
  - The engine starts 2 minutes after the last sync, so "working out your numbers" for about three minutes is normal.
- **The first look** opens only on a run saved after every connected source was read in full, so it never shows numbers without their Stripe.
