# Accounts data model

People, companies, leads, invites and the audit log (S3.1). Back to the [architecture index](README.md).

## Tables

All in `public`, all with row-level security on. None holds a client's financial numbers.

| Table                 | One row per                              | Notes                                                                                                                                                                                   |
| --------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `companies`           | client company                           | Name, legal name, website, stage, team size, fiscal-year start month, currency (USD only), timezone, `plan_code`, `is_test`, `status`, `onboarding_completed_at`                        |
| `profiles`            | login                                    | Created by a trigger on `auth.users`. A person can change only their own `full_name`                                                                                                    |
| `memberships`         | person × company                         | Role: `owner`, `admin`, `member` or `viewer`. Created when an invite is accepted                                                                                                        |
| `staff`               | StratiqAI team member                    | Role: `admin`, `sales` or `support`. Separate from memberships: staff belong to no company                                                                                              |
| `leads`               | early-access form submission             | The fields of the [lead form contract](../api/leads.md), plus `status` (`new`, `contacted`, `closed-won`, `lost`) and `notes`                                                           |
| `invites`             | invitation into a company                | Email, role, who sent it, `sent_at`, `send_count`, `expires_at`, `accepted_at`, `status` (`pending`, `accepted`, `cancelled`, `expired`). One open invite per email per company         |
| `audit_log`           | change                                   | Who, what, which row, when, from where. Append-only                                                                                                                                     |
| `break_glass_access`  | time-limited staff access to one company | Reason, opened, expires (4 hours at most), closed                                                                                                                                       |
| `onboarding_progress` | client company                           | Where it is on the way in, one status per step (S4.1). Made by a trigger; only the server writes it; staff read it, so it holds no numbers. See [onboarding](../runbooks/onboarding.md) |

```mermaid
erDiagram
  auth_users ||--|| profiles : "trigger"
  profiles ||--o{ memberships : has
  companies ||--o{ memberships : has
  profiles ||--o| staff : "may be"
  companies ||--o{ invites : has
  leads ||--o{ invites : "converted into"
  leads }o--o| companies : "converted_company_id"
  profiles ||--o{ break_glass_access : opens
  companies ||--o{ break_glass_access : about
```

## Access helpers

In the `private` schema, which the API does not expose. Each runs as its owner with an empty `search_path`.

| Helper                                      | True when                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------- |
| `private.is_member(company_id)`             | The caller belongs to the company, in any role                                        |
| `private.has_role(company_id, role)`        | The caller's role is `role` **or higher** (owner > admin > member > viewer)           |
| `private.is_staff(role)`                    | The caller is active staff with exactly that role; with no role given, any staff role |
| `private.shares_company_with(user_id)`      | The caller and that person belong to a company together                               |
| `private.has_break_glass(company_id)`       | The caller is staff and holds an open, unexpired break-glass access for the company   |
| `private.can_read_company_data(company_id)` | `is_member` or `has_break_glass`. **Every table of client numbers uses this to read** |

The API roles can't call these by name: policies reach them because a policy is stored already parsed. The database tests prove both halves.

## Who can do what

The full matrix is in [`docs/security/roles.md`](../security/roles.md). In short:

- A member sees their own company, its people and nothing of any other company.
- Owners and admins edit the company's details and invite members and viewers. They can't change the plan, the status or the test flag: a trigger keeps those for the team.
- Viewers read and never write.
- Staff see leads, invites and the list of companies. They get no policy on any table of client numbers.
- Staff may change a lead's `status` and `notes`, and nothing else. **Converting a lead** (S3.4.3) happens only in `public.convert_lead_to_client(staff_user_id, lead_id, plan)`:
  - it is callable by the service role only;
  - it checks the staff member is an active admin or sales;
  - in one transaction it creates the company, the owner's invite and the lead's closed-won status;
  - it refuses with `SQ001` when the lead was already converted;
  - it refuses with `SQ002` when the lead's email already has a login with a company or on the team (one company per login).
- Memberships are never inserted from the browser. They are created when an invite is accepted. An owner or admin may change a teammate's `role` and nothing else on the row (stabilization ST3).
- Invites: a signed-in owner or admin gives only the email, company and role. The database sets who sent it (`invited_by`, from the session) and when it ends (`expires_at`, 7 days). The only change a signed-in person may make afterwards is to cancel an open invite. Re-sending and extending happen on the server, with its own key.
- **One company per login (ADR-0060, point 8).** `accept_invites_for` joins a login to one company only: the oldest open invite wins when the login has no company yet. Every open invite for a second company is cancelled, and the cancellation goes to the audit log as `invites.cancelled_second_company`.

## Audit log

- A row trigger on `companies`, `profiles`, `memberships`, `staff`, `leads` and `invites` writes one entry per insert, update or delete, so no code path can forget.
- An entry holds the actor (`actor_id`, and `actor_type`: `user`, `staff`, `service` or `system`), the action (`leads.update`), the table and row, the company, the time, and where it came from (`ip`, `user_agent`).
- `details` lists the fields that changed, and the before and after of `status`, `role`, `active`, `plan_code` and `is_test`. It never holds names, emails, notes or money.
- The server sends the browser's address and the signed-in person in the headers `x-sq-ip`, `x-sq-user-agent` and `x-sq-actor`. All three count only on a request made with the server's own key (stabilization ST3). On a request made with a signed-in person's session, anyone calling the API could set them, so `ip` and `user_agent` hold what the database's gateway saw, and the claimed values are kept in `details` as `reported_ip` and `reported_user_agent`.
- `private.write_audit(...)` logs events that are not a row change. The server reaches it through `public.audit_event(...)`, which only the service role may call.
- **Append-only:** a trigger refuses `UPDATE`, `DELETE` and `TRUNCATE` for every role, the service role included. Only a database superuser who first disables the trigger could get past it.
- Staff admins read the whole log. A company's owner and admins read their own company's entries.

## Break-glass access

Staff can't read a client's numbers by default. When support needs to look:

1. A staff `admin` or `support` member asks for it in the admin console. The server checks their staff role from their session, then calls `public.open_break_glass(staff_user_id, company_id, reason, minutes)` with its own key. The function checks the staff role again. The reason must be at least 10 characters. The access lasts 60 minutes by default, 4 hours at most.
2. The opening is written to the audit log with the reason.
3. Until it expires or is closed with `public.close_break_glass(staff_user_id, id)`, `private.can_read_company_data` is true for that one staff member and that one company.

Sales staff can't have one. The access table can't be written directly, and the two functions can't be reached through the API by anyone signed in or signed out: only the service role may execute them.

## Functions with elevated rights

No `SECURITY DEFINER` function in `public` is callable by a signed-in person (Supabase's security advisor checks this). `accept_invites_for`, `convert_lead_to_client`, `open_break_glass`, `close_break_glass` and `audit_event` are callable by the service role only, and take the acting person as an argument. The server calls them after verifying the session.

## Migrations

| File                                             | Block                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| `20261119014329_companies.sql`                   | S3.1.1                                                                         |
| `20261119014343_profiles_and_memberships.sql`    | S3.1.2                                                                         |
| `20261119014351_staff.sql`                       | S3.1.3                                                                         |
| `20261119014401_leads.sql`                       | S3.1.4                                                                         |
| `20261119014412_invites.sql`                     | S3.1.5                                                                         |
| `20261119014441_access_helpers_and_policies.sql` | S3.1.6                                                                         |
| `20261119014509_audit_log.sql`                   | S3.1.7                                                                         |
| `20261119014527_break_glass_access.sql`          | S3.4.6                                                                         |
| `20261119131815_accept_invites.sql`              | S3.2.2                                                                         |
| `20261119132728_advisor_fixes.sql`               | S3.2 (advisor findings on S3.1)                                                |
| `20261119132754_st3_security_fixes.sql`          | Stabilization ST3 (memberships, invites, one company per login, audit headers) |
| `20261119132811_convert_lead.sql`                | S3.4.3 (convert a lead; lead column grants)                                    |
| `20261223090000_onboarding_progress.sql`         | S4.1.1                                                                         |

## Tests

`supabase/tests/database/0002_accounts_rls.test.sql`, `0003_audit_log.test.sql`, `0004_break_glass.test.sql`, `0005_accept_invites.test.sql`, and `0011_every_company_table.test.sql`, which sweeps every company table at once (S3.6.1). Run them with `pnpm test:rls`.
