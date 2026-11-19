# Local test logins

Back to the [runbooks index](README.md).

**These are test-only values for the local Supabase stack.** They are created by `supabase/seed.sql` on `pnpm db:reset` (and on `supabase start` in CI). They exist nowhere else, open nothing real, and are never applied to the cloud project.

| Who                        | Email                              | Password           | Lands on                 |
| -------------------------- | ---------------------------------- | ------------------ | ------------------------ |
| StratiqAI staff admin      | `admin@stratiqai.local`            | `LocalAdmin2026`   | `/admin` (admin console) |
| Founder of **Practice Co** | `founder@practice.stratiqai.local` | `LocalFounder2026` | `/home` (the app)        |

- The staff admin signs in at `http://localhost:3000/admin/sign-in`.
- The founder signs in at `http://localhost:3000/sign-in`. Practice Co is flagged as a test company and its onboarding is already complete. Its numbers arrive in S5.
- Every other login is made the real way: a staff member converts a lead or sends an invite, and the invitee sets their own password from the email in the local mail catcher (`http://127.0.0.1:54324`).

## Getting them back

`pnpm db:reset` rebuilds the database and recreates both logins.

## Making a staff member in the cloud project

There is no screen for this yet. After the person has a login (through an invite), a database owner runs, in the Supabase SQL editor:

```sql
insert into public.staff (user_id, role)
select id, 'admin' from public.profiles where email = 'person@example.com';
```

The insert is written to the audit log.
