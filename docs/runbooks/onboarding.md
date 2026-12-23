# Onboarding

How a new client gets from the invite to their own numbers. Screens: [`../design/screens/onboarding.md`](../design/screens/onboarding.md). How they got invited: [`../architecture/invite-flow.md`](../architecture/invite-flow.md).

**Where it stands (23 Dec 2026):** S4 is being built in five parts. Part A, the saved steps and the admin progress, is built. Until part B, `/onboarding` still shows the placeholder page, so nobody moves past step 2 yet.

| Part | What                                                                                     | State   |
| ---- | ---------------------------------------------------------------------------------------- | ------- |
| A    | Saved steps, their rules, progress in the admin console                                  | Built   |
| B    | Welcome and company details                                                              | Not yet |
| C    | QuickBooks and Stripe connected for real, inside onboarding                              | Not yet |
| D    | Live progress while the books are read; the first look, with the forecast's track record | Not yet |
| E    | The whole path walked on beta with a new test company                                    | Not yet |

## The steps

| #   | Step               | Required?                          | Saved as                                                  |
| --- | ------------------ | ---------------------------------- | --------------------------------------------------------- |
| 1   | Set password       | Yes                                | Supabase Auth (S3)                                        |
| 2   | Welcome            | Yes                                | `welcome_seen_at`                                         |
| 3   | Company details    | Yes                                | `details_saved_at`; the details go on `companies`         |
| 4   | QuickBooks         | Yes (no skip; leave and come back) | `quickbooks_status`: `connected`, `failed`, `cancelled`   |
| 5   | Stripe             | No ("I don't use Stripe")          | `stripe_status`: also `skipped`                           |
| 6   | Reading your books | Yes (safe to leave)                | `first_sync_status` and its times                         |
| 7   | First look         | Yes                                | `first_look_at`, then `companies.onboarding_completed_at` |

- The **plan and card** step of the original design is left out until billing (S4.3) is built. It will bring its own columns.
- One row per company in `onboarding_progress`, made by a trigger when the company is created. Members and staff read it, **only the server writes it**, and every change is in the audit log.
- Staff read this table, so nothing financial is ever stored in it.
- It records how onboarding went. Whether QuickBooks or Stripe is connected today is in `connections`; the first load's counts are in `sync_runs`.
- Resuming lands on the first step that is neither done nor skipped, and a later step can't be opened early. The rules and their tests: `apps/app/src/lib/onboarding/steps.ts`.

## The admin console

- **Clients list:** under "Onboarding in progress", the step, for example "Step 4 of 7 · QuickBooks (needs a retry)".
- **Client page:** every step and its state.
