# Local test logins

Back to the [runbooks index](README.md).

**These are test-only values for CI's throwaway database.** `supabase/seed.sql` creates them when CI starts its stack. They exist nowhere else, open nothing real, and are never applied to the cloud project: their passwords are in this repo.

**On Arnav's machine** the app uses the cloud project, so these logins don't exist there. See "Your own logins in the cloud project" below.

| Who                        | Email                              | Password           | Lands on                 |
| -------------------------- | ---------------------------------- | ------------------ | ------------------------ |
| StratiqAI staff admin      | `admin@stratiqai.local`            | `LocalAdmin2026`   | `/admin` (admin console) |
| Founder of **Practice Co** | `founder@practice.stratiqai.local` | `LocalFounder2026` | `/home` (the app)        |

- The staff admin signs in at `http://localhost:3000/admin/sign-in`.
- The founder signs in at `http://localhost:3000/sign-in`. Practice Co is flagged as a test company and its onboarding is already complete. Its numbers arrive in S5.
- Every other login is made the real way: a staff member converts a lead or sends an invite, and the invitee sets their own password from the email in the local mail catcher (`http://127.0.0.1:54324`).

## Getting them back

They are recreated every time CI starts its stack.

## Your own logins in the cloud project

Sign-ups are off, so logins are made by hand once, and you set each password yourself:

1. Supabase → StratiqAI → Authentication → Users → **Add user** → **Create new user**, with your email and a password of your choice (tick "Auto confirm user").
2. To use the admin console, make that login staff (below).
3. To see the app as a founder, invite a second address from the admin console (it receives a real email from Supabase; a few an hour until Resend is set up), or make a second user the same way and add it to Practice Co.

Practice Co (a test company) is already in the cloud project.

## Making a staff member in the cloud project

There is no screen for this yet. After the person has a login (through an invite), a database owner runs, in the Supabase SQL editor:

```sql
insert into public.staff (user_id, role)
select id, 'admin' from public.profiles where email = 'person@example.com';
```

The insert is written to the audit log.
