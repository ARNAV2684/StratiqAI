# Roles and permissions

Who can do what in StratiqAI (S3.6.3). The database enforces every line of this with row-level security (RLS); the app's page guards only decide where people land. The policies are in `supabase/migrations/` (latest versions: `20261119132728_advisor_fixes.sql` and `20261119132754_st3_security_fixes.sql`); the data model is in [`../architecture/accounts-data-model.md`](../architecture/accounts-data-model.md).

Everyone in both groups below needs two-step sign-in, whatever their role, once its switch is on ([ADR-0115](../decisions/ADR-0115-two-step-for-every-role.md)).

There are two kinds of people, and they never overlap:

- **Clients** belong to one or more companies (a fractional CFO has several; ADR-0106), with a role in each, and each company is its own tenant: **owner > advisor = admin > member > viewer**. An **advisor** is a fractional CFO working for the company (ADR-0107): an admin's rights, never over the owner or the plan. A higher role can do everything a lower one can.
- **Staff** are the StratiqAI team, with a role: **admin**, **sales** or **support**. Staff belong to no company.

## Clients, inside their own company

| What                                                | Owner | Advisor | Admin | Member | Viewer |
| --------------------------------------------------- | :---: | :-----: | :---: | :----: | :----: |
| See the company, its numbers and its people         |   ✓   |    ✓    |   ✓   |   ✓    |   ✓    |
| Edit the company's details (name, website…)         |   ✓   |    ✓    |   ✓   |        |        |
| Change the plan, status or test flag                |       |         |       |        |        |
| Invite a member or viewer                           |   ✓   |    ✓    |   ✓   |        |        |
| Invite an admin or owner                            |       |         |       |        |        |
| Invite, or remove, the Advisor (CFO)                |   ✓   |         |       |        |        |
| Leave the company                                   |       |    ✓    |       |        |        |
| Cancel an open invite                               |   ✓   |    ✓    |   ✓   |        |        |
| Change a member's or viewer's role, or remove them  |   ✓   |    ✓    |   ✓   |        |        |
| Change an advisor; change or remove an admin, owner |       |         |       |        |        |
| Save a what-if                                      |   ✓   |    ✓    |   ✓   |        |        |
| Read the company's audit log                        |   ✓   |    ✓    |   ✓   |        |        |

Notes:

- The plan, status and test flag belong to our team: a trigger refuses a client's change.
- A client never adds a membership directly. Memberships are created only when an invite is accepted (`accept_invites_for`, server only).
- The database sets who sent an invite and when it ends (7 days); a client can't choose either.

## The owner approves the CFO

A company's link to its fractional CFO is the owner's to make and either side's to end (SEC2.E, ADR-0107):

1. **The owner invites** them as Advisor (CFO) from the Team page. The invite is the approval. Admins and advisors can't invite one; only the owner (or StratiqAI staff) can, and only the owner can cancel it.
2. **The CFO accepts.** New to StratiqAI: the usual invite email. Already has a login: an email with a plain link (no token) to `/accept-invites`, which asks them to sign in, shows what's waiting and joins on their click. **Signing in never joins a company by itself**; only a new login, with no company yet, joins by choosing its password. Joining is done by `accept_invites_for` on the server, and they land in the company they just joined. When no email can go out, the invite stays open and the owner copies that same link from Open invites (Arnav, 23 Dec 2026: "Show a link to share"); it works only for the invited address, signed in.
3. **Either side ends it:** the owner presses Remove on the CFO's row, or the CFO presses "Leave this company". Each asks "are you sure?" first. Admins and members can't remove a CFO.

Every step changes a row in `invites` or `memberships`, so the audit triggers log each one.

## Several companies: the active company

A person in several companies (a fractional CFO, ADR-0106) works in one at a time: **the active company** (SEC2.B).

- It is kept in an httpOnly cookie, `sq_company`, that the browser's scripts can't read.
- On every request the server reads the person's **live memberships** through row-level security and uses the cookie only if it names one of them; otherwise it uses their first company. A cookie naming any other company is ignored, so it can choose but never grant.
- Switching (`switchCompanyAction`) checks the membership again and writes `session.company_switched` (or `session.company_switch_refused`) to the audit log.
- Every page, API route, Nova and memory read their company from `getSession`, never from the request. Leaving a company ends it on the next request; the person moves to their next company.

- **The switcher** (SEC2.C) sits at the top of the menu, under the logo, and in the onboarding header, only for someone in several companies: a card with the company's badge, its name and **Switch company** opens a list of the person's other companies with their role in each. Someone in one company sees just the name, at the foot of the menu. Design page: `/design/company-switcher`.

Code and tests: `apps/app/src/lib/auth/active-company.ts`, `session.ts`, `switch-company.ts`, `components/company/company-switcher.tsx`.

## Clients, outside their own company

**Nothing.** No role in one company can read, change or delete any row of another company: its details, people, invites, audit entries or numbers. `supabase/tests/database/0011_every_company_table.test.sql` checks this across every company table, including tables added later. Signed-out visitors can read no table at all.

## Staff

| What                                                                                              |      Admin       | Sales |     Support      |
| ------------------------------------------------------------------------------------------------- | :--------------: | :---: | :--------------: |
| See leads                                                                                         |        ✓         |   ✓   |        ✓         |
| Change a lead's status and notes                                                                  |        ✓         |   ✓   |                  |
| Convert a lead, or add a client by hand (creates the company and the owner's invite)              |        ✓         |   ✓   |                  |
| See the list of client companies and their people                                                 |        ✓         |   ✓   |        ✓         |
| See which onboarding step a client is on                                                          |        ✓         |   ✓   |        ✓         |
| Edit a company, pause, close or reopen it ([how](../runbooks/client-health.md))                   |        ✓         |   ✓   |                  |
| See whether a client's QuickBooks and Stripe are working (status only)                            |        ✓         |   ✓   |        ✓         |
| Refresh a client's data now                                                                       |        ✓         |       |        ✓         |
| Send, re-send and cancel invites                                                                  |        ✓         |   ✓   |                  |
| Change or remove any membership                                                                   |        ✓         |       |                  |
| Reset a client person's two-step sign-in, with a reason ([lost phone](../runbooks/lost-phone.md)) |        ✓         |       |        ✓         |
| See the staff list                                                                                |        ✓         | self  |       self       |
| Read the whole audit log                                                                          |        ✓         |       |                  |
| **See a client's numbers**                                                                        | break-glass only | never | break-glass only |
| Make someone staff                                                                                |                  |       |                  |

### Plans and payments never open a company

Buying, changing or losing a plan gives nobody access and takes nobody's away (security sprint SEC2.F). Only an accepted invite makes a membership, and only a membership (or a break-glass) opens a company's data. How many clients a CFO's plan covers, and whether their own firm counts as one, will be a billing question only; access is the same either way. Two checks keep it so:

- the database test `0031` (below);
- an import wall in `pnpm lint`: billing code can't create or change access, and the code that decides access can't look at a plan (`packages/config/src/walls.mjs`, rule 6). It covers what the database can't: a payment webhook runs with the server's own key, past row-level security.

### Break-glass: the only way staff see a client's numbers

By default no staff member sees any client's financial numbers. When support needs to look, a staff **admin** or **support** member opens a break-glass access in the admin console:

- it names one company and needs a written reason (10 characters or more);
- it lasts 60 minutes by default, 4 hours at most, and can be closed early;
- opening it is written to the audit log with who, which company and the reason;
- sales staff can't have one.

Every table of client numbers reads through `private.can_read_company_data(company_id)`: the caller is a member of that company, or holds an open break-glass for it. Details: [`../architecture/accounts-data-model.md`](../architecture/accounts-data-model.md#break-glass-access).

Taking someone off the staff is done by hand too: set `active = false` on their row, then `select public.end_sign_ins('<their user id>');` so their open sign-ins end (SEC3.D).

Making someone staff, and the server's own key, are outside the API: staff rows are added by a migration or by hand in the database, never from the app.

## Where it's tested

| Test                                        | What it proves                                                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `0001_rls_default.test.sql`                 | Every public table has RLS on; a new table gets it automatically                                            |
| `0002_accounts_rls.test.sql`                | Each client and staff role, table by table                                                                  |
| `0003_audit_log.test.sql`                   | Who reads the log; nobody edits it                                                                          |
| `0004_break_glass.test.sql`                 | Staff see no numbers by default; break-glass rules                                                          |
| `0005_accept_invites.test.sql`              | Invites become memberships safely                                                                           |
| `0006_convert_lead.test.sql`                | Only admin and sales staff convert, all-or-nothing                                                          |
| `0010_st3_security_fixes.test.sql`          | Memberships and invites can't be bent; invites join every company that sent one                             |
| `0011_every_company_table.test.sql`         | No company reaches another's rows, in any company table, now or later                                       |
| `0027_several_companies.test.sql`           | One person in two companies: both seen, a third unseen, rights per company, leaving one ends it at once     |
| `0028_advisor_role.test.sql`                | The advisor (CFO) has an admin's rights and never touches the owner, admins or the plan                     |
| `0029_onboarding_progress.test.sql`         | Members and staff read onboarding steps; nobody writes them from the browser                                |
| `0030_owner_approves_advisor.test.sql`      | Only the owner's invite brings a CFO in; the owner can remove them and they can leave; each step is audited |
| `0031_billing_never_grants_access.test.sql` | No plan, on either side, opens a company; no access rule looks at one; an accepted invite does              |
| `0032_two_step_required.test.sql`           | Every table, new ones too, stays shut until the sign-in is complete; who must have two-step                 |

Run them with `pnpm test:rls` (CI only: it needs the throwaway database).
