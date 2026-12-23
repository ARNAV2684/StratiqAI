# Restore drill

Security sprint SEC1.G. A backup that has never been restored can't be trusted. The drill is done **once before the first real company**, then every quarter, and after any change to how backups work. Each run is written down at the end of this page.

Targets (proposed in the security roadmap): recovery point **24 hours** (Pro's daily backup), recovery time **8 hours**.

## Before you start

- Production exists ([`production.md`](production.md)) and has at least one daily backup (Database → Backups).
- You have a database URL for production with a read-only role, or the dashboard's connection string, in your password manager. Never paste it into a chat or a doc.
- Note the time you start. The clock runs until step 6 passes.

## Steps

1. **Count production's rows.** In a terminal, from the repo:
   ```powershell
   $env:SUPABASE_DB_URL = "<production database URL>"
   node scripts/db/row-counts.mjs > before.json
   ```
   It prints table names and counts only, inside a read-only transaction.
2. **Restore into a throwaway project, never over production.** In Supabase: Database → Backups → pick the latest daily backup → **Restore to a new project** (name it `restore-drill-YYYY-MM-DD`, same region). Wait for it to finish.
3. **Count the restored rows and compare.**
   ```powershell
   $env:SUPABASE_DB_URL = "<restored project's database URL>"
   node scripts/db/row-counts.mjs --compare before.json
   ```
   Rows written to production after the backup's time are expected differences. Everything else must match.
4. **Row-level security survived.** With the same URL: `pnpm db:check-rls`. It must say every table has row-level security and a policy (the deliberate server-only tables are listed in [`supabase.md`](supabase.md)).
5. **Connection tokens.** In the restored project's SQL editor, count the rows of `vault.secrets`, then check that one decrypts (`select count(*) from vault.decrypted_secrets where decrypted_secret is not null`, a count only). Write down whether they decrypt: if a restore into a new project can't read them, a real recovery means asking each company to reconnect QuickBooks and Stripe, and the recovery-time target must allow for that. **Treat the restored project like production:** same people, MFA on.
6. **Stop the clock.** Write the time taken against the 8-hour target.
7. **Delete the throwaway project.** It holds real data.

## After a real recovery

Companies deleted since that backup are back in the restored database. Delete them again from the private offboarding register ([`delete-a-company.md`](delete-a-company.md)) before anyone uses it.

## If something fails

Stop and write it down below. A failed drill is a release-gate blocker: fix the cause (backup settings, missing extension, a migration that doesn't replay) and run the drill again.

## Drill log

| Date | Who | Backup used | Rows match | RLS check | Time taken | Notes |
| ---- | --- | ----------- | ---------- | --------- | ---------- | ----- |
|      |     |             |            |           |            |       |
