# Security alerts: what each email means and what to do

StratiqAI emails one named person when something looks wrong. Security sprint SEC5.E. Clients never get these emails. An alert holds no amount, no password and no client's email address: it names the company and, where it helps, a login's **user id**.

A job looks every five minutes (`security-alerts`, in Inngest), so an alert can come a few minutes late.

| Alert                                  | Sent when                                                                        | Sent again                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Failed sign-ins**                    | 10 or more wrong passwords in 15 minutes, over all logins together               | At most once an hour, and only for 10 new ones                  |
| **Wrong phone codes**                  | 5 or more wrong codes in 15 minutes for one person                               | The same, for each person                                       |
| **A sync failed**                      | A company's newest QuickBooks or Stripe sync failed, after its automatic retries | Once a night while it stays broken. None if a later sync worked |
| **Our team opened a client's numbers** | Every time support access is opened, however it was opened                       | Never: one email for each opening                               |

## Who gets them

`SECURITY_ALERTS_TO`: one address, the incident owner's. While it is empty they go to `TEAM_INBOX`. If both are empty and an alert is due, the job **fails** and the alert waits, up to a day: look for a red `security-alerts` run in Inngest.

Emails need `RESEND_API_KEY` and an `EMAIL_FROM` that Resend accepts ([emails.md](emails.md)). Until our own domain is verified that is `StratiqAI <onboarding@resend.dev>`, which delivers only to the Resend account's own login address, so `SECURITY_ALERTS_TO` must be that address.

A new job runs on a deployed app only after the app is synced in Inngest (Apps → the app → **Resync**).

## Failed sign-ins

1. The email says which login was tried most. Find the person from the user id, in Supabase's SQL editor:

   ```sql
   select email, full_name from public.profiles where id = '<user id>';
   ```

2. **Call them.** If they forgot their password: point them to "Forgot password". Done.
3. If it wasn't them, or many different logins were tried, see where it came from:

   ```sql
   select occurred_at, ip, user_agent, details ->> 'area' as page
     from public.audit_log
    where action = 'auth.sign_in_failed' and occurred_at > now() - interval '2 hours'
    order by occurred_at desc;
   ```

   Did a sign-in from the same address work afterwards (`action = 'auth.signed_in'` or `'auth.password_accepted'`)? Then someone is in: [incidents.md](incidents.md), "Lock one person out".

"No login here has that address" means the address tried isn't one of ours: a guess, or a typing mistake.

## Wrong phone codes

The more serious one: each time, the **password was right**. Call the person now, on a number you had before. If it was them, their phone's clock is probably wrong. If it wasn't, someone has their password: [incidents.md](incidents.md), "Lock one person out", then a new password before they are let back in.

## A sync failed

1. Read the reason:

   ```sql
   select source, kind, started_at, finished_at, error
     from public.sync_runs
    where company_id = '<company id>' and status = 'failed'
    order by started_at desc limit 5;
   ```

2. "The sign-in approval was withdrawn or has expired", or "access was removed by the company": the owner has to connect again, in **Connections**. Tell them; their numbers stay, but stand still.
3. Anything else: open the run in Inngest. If several companies failed at once, look at the provider's own status page first, and then at whether one of our keys was just replaced ([rotate-keys.md](rotate-keys.md)).

## Our team opened a client's numbers

The button opens the client's page in the admin console, where the reason is. Expected it? Done. If not, call the person named. If it wasn't them, their login is in someone else's hands: [incidents.md](incidents.md), "Lock one person out".

## What these alerts don't see

They come from inside our own app. If the whole app or Inngest is down, nothing is sent.

## Try them

CI fires each one on a throwaway database and checks that the email arrives (`packages/jobs/src/alerts/alerts.db.test.ts`). On staging, once the settings above are in: open a made-up company's numbers from the admin console, with a reason. The email comes within five minutes. Write the date here.

| Date    | Who | Which alert | Arrived after |
| ------- | --- | ----------- | ------------- |
| Not yet |     |             |               |
