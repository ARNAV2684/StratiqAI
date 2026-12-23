# Runbooks

Local setup, the access register, connecting sandboxes, rotating keys, incidents and restores.

Back to the [docs index](../README.md).

## Contents

- [local-setup.md](local-setup.md): from a fresh clone to everything running.
- [supabase.md](supabase.md): local stack, migrations, the cloud project.
- [access.md](access.md): every service, who owns it, where its secret lives.
- [local-logins.md](local-logins.md): the test logins of the local stack.
- [onboarding.md](onboarding.md): a new client's steps, from the invite to their own numbers (S4).
- [stripe-data.md](stripe-data.md): reading a client's Stripe; the practice sandbox is read-only (S6).
- [quickbooks.md](quickbooks.md): reading a client's QuickBooks; the Intuit sandbox for the live connect (S7).
- [lost-phone.md](lost-phone.md): someone lost the phone they get sign-in codes on (SEC3.C).
- [client-health.md](client-health.md): who needs help, refreshing a client's data, and pausing, closing or reopening a client.
- [deploy.md](deploy.md): the app on Vercel; beta at `beta.stratiqai.ai` on staging keys, what each deploy needs, rollback.
- [production.md](production.md): the production database and its keys, prepared for the security sprints (SEC1).
- [production-migrations.md](production-migrations.md): migrations reach production only through CI, after an approval (SEC1.B).
- [delete-a-company.md](delete-a-company.md): a company leaves and asks us to delete its data (SEC5.C).
- [incidents.md](incidents.md): something went wrong: the first hour, cutting access, who is told (SEC5.D).
- [alerts.md](alerts.md): the security alert emails: what each means and what to do (SEC5.E).
- [rotate-keys.md](rotate-keys.md): replacing any of our keys, one by one (SEC5.D).
- [restore.md](restore.md): the restore drill, step by step, with its log (SEC1.G).
