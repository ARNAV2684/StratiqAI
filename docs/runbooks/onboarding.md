# Onboarding

How a new client's onboarding works and how to walk it (S4.5.3). Screens: [`../design/screens/onboarding.md`](../design/screens/onboarding.md). How they got invited: [`../architecture/invite-flow.md`](../architecture/invite-flow.md).

## The steps

| #   | Step               | Address                  | Required?                          | Saved as                                                                      |
| --- | ------------------ | ------------------------ | ---------------------------------- | ----------------------------------------------------------------------------- |
| 1   | Set password       | `/set-password` (S3)     | Yes                                | Supabase Auth                                                                 |
| 2   | Welcome            | `/onboarding/welcome`    | Yes                                | `welcome_seen_at`                                                             |
| 3   | Company details    | `/onboarding/company`    | Yes                                | the `companies` row, `details_saved_at`                                       |
| 4   | Plan and card      | `/onboarding/plan`       | No                                 | `plan_status`: `skipped` until billing exists                                 |
| 5   | QuickBooks         | `/onboarding/quickbooks` | Yes (no skip; leave and come back) | `quickbooks_status`: `connected`, `failed`, `cancelled`                       |
| 6   | Stripe             | `/onboarding/stripe`     | No ("I don't use Stripe")          | `stripe_status`: also `skipped`                                               |
| 7   | Reading your books | `/onboarding/reading`    | Yes (safe to leave)                | `first_sync_*`, `reading` (the counts)                                        |
| 8   | First look         | `/onboarding/first-look` | Yes                                | `first_look_at`; then `companies.onboarding_completed_at` and status `active` |

- One row per company in `onboarding_progress`, created by a trigger when the company is created. Members and staff read it; **only the server writes it** (no browser grants), and every change is in the audit log.
- `/onboarding` resumes at the first step neither done nor skipped. A later step can't be opened early. The rules and their tests: `apps/app/src/lib/onboarding/steps.ts`.
- Only the owner and admins move onboarding forward. Members and viewers see "Your team is setting up StratiqAI".
- Finishing opens Nova's Wake and Boot once (S2.2.5), then the Command Center.

## Practice connections (until S6 and S7)

QuickBooks and Stripe can't be connected for real yet. Each connect step has a **Practice connection** chooser: "It connects", "It fails" or "I cancel it", so every state can be seen. "Reading your books" then counts up to the practice company's counts over about 12 seconds, worked out from when it started (`apps/app/src/lib/onboarding/practice-reading.ts`), so it needs no job runner. S6 and S7 replace both with the real connections and first-load jobs, writing the same `reading` counts.

## The admin console

- **Clients list:** "Onboarding in progress" plus the step, for example "Step 5 of 8 · QuickBooks (needs a retry)" (S4.1.3).
- **Client page:** every step's state, and **invite to first numbers** in minutes (from the company's creation to the first load finishing; target under 15, S4.6.3).

## Walking it locally

The cloud database must have migration `20261124090000_onboarding_progress.sql` first ([`supabase.md`](supabase.md)). Then, with `pnpm dev` running:

1. Admin console → convert a lead whose work email you can read (with Resend's test sender, only `info@stratiqai.ai`, see [`emails.md`](emails.md)).
2. Open the invite, set a password, and walk the steps. Use the practice chooser to see a failure.
3. Sign out mid-way and back in: you land on the same step.

Walking it creates a real company and login in the cloud database. The admin console can't flag or remove a company yet; to mark it as a test company, set `is_test = true` on its `companies` row in the Supabase dashboard.

## Resetting a company's progress (cloud, by hand)

Only for a test company, in the Supabase SQL editor:

```sql
update public.onboarding_progress
set welcome_seen_at = null, details_saved_at = null, plan_status = 'pending', plan_at = null,
    quickbooks_status = 'pending', quickbooks_at = null, stripe_status = 'pending', stripe_at = null,
    first_sync_status = 'pending', first_sync_started_at = null, first_sync_finished_at = null,
    reading = '{}', first_look_at = null
where company_id = '<company id>';
update public.companies set onboarding_completed_at = null, status = 'onboarding' where id = '<company id>';
```

## Billing

Set aside on 24 Nov 2026 (Arnav: "keep billing part side for now"). The test cards and replaying a billing webhook are written here when S4.3 is built.
