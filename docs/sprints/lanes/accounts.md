# Accounts lane (S3, S4)

The live status of the accounts lane in the overnight run of 19–20 Nov 2026. The main session owns `PROGRESS.md`; this page is the lane's own record.

## Pull requests (merge in this order)

| Chunk | Title                               | Status |
| ----- | ----------------------------------- | ------ |
| S3.1  | Data model for people and companies | Open   |

## Blocks done

- S3.1.1 to S3.1.7: tables, helpers, policies, audit log.
- S3.4.6: break-glass access (table, functions, policy helper, tests). The admin screen for it arrives with S3.4.

## Blocks blocked

None yet.

## Decisions

None yet.

## Migrations (apply to the cloud in this order)

1. `20261119010000_companies.sql`
2. `20261119010100_profiles_and_memberships.sql`
3. `20261119010200_staff.sql`
4. `20261119010300_leads.sql`
5. `20261119010400_invites.sql`
6. `20261119010500_access_helpers_and_policies.sql`
7. `20261119010600_audit_log.sql`
8. `20261119010700_break_glass_access.sql`

`supabase/seed.sql` is local and CI only. It is never applied to the cloud.

## How to demo

See [`docs/runbooks/local-logins.md`](../../runbooks/local-logins.md) for the two test logins. The click-by-click demo is added as the screens land.
