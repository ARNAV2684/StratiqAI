# The server's own database key

Security sprint SEC4.B (24 Dec 2026).

The app talks to the database in two ways:

| Client                                                   | What it may read or change                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| **The person's own** (`createClient`, `supabase/server`) | What row-level security (RLS) lets that person see. The database decides |
| **The server's** (`createAdminClient`, `createServerDb`) | Everything: it skips RLS. Our code decides, so our code has to check     |

**Use the person's own client unless the database has no rule that would let them do it**, such as a save only the server may make. Some work has nobody signed in at all: jobs, webhooks, the website's form.

## The one check

Code that works for a signed-in person in their company gets the server's key from one place:

```ts
const db = await companyAdminClient(session, companyId, 'admin');
```

`companyAdminClient` (`apps/app/src/lib/auth/company-access.ts`) first asks `assertCompanyAccess`: is this person working in this company, and is their role this high or higher? If not, it throws and no client is made.

- `session` comes from `getSession()`, and `companyId` from that session's active company. Never from the request.
- It is the last check, not the first. A page or route still answers someone who may not do a thing in plain words before it gets here.
- The database's own rules and triggers stay as they are, behind it.

| Work                                           | Lowest role |
| ---------------------------------------------- | ----------- |
| Connect or disconnect QuickBooks or Stripe     | admin       |
| Save onboarding and the company's details      | admin       |
| Save a what-if                                 | admin¹      |
| Add, change, forget or pause memories          | member      |
| Ask Nova; delete or bring back a chat; a thumb | viewer      |

¹ The guard asks for a viewer here and the save itself for an admin, so a refusal is worded and logged in one place (`saveWhatIf`).

An advisor (CFO) counts as an admin ([roles.md](roles.md)). Invite emails have a check of their own, because our staff and the invited person send them too: `sendInviteEmail` (`apps/app/src/lib/invites/send.ts`) is told who is sending and checks they may.

## The list, and the check in CI

`packages/config/src/server-key-files.mjs` names every file that may use the key, with its reason. `pnpm lint` fails, on a laptop and in CI, when:

- a file that isn't listed uses the key, in any of the ways to get it;
- a file marked `guarded` takes the plain key instead of `companyAdminClient`;
- a listed file no longer uses the key, so the list stays true.

Tests aren't counted. **Adding a line is a decision to review:** try the person's own client first, then `companyAdminClient`, and say in the pull request why neither will do.

## Where it's tested

| Test (`apps/app/src/…`)                                        | What it proves                                                                                                                                       |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/auth/company-access.test.ts`                              | Every role at every level; another company, no company, signed out: no client is made                                                                |
| `app/api/connect/callbacks.test.ts`                            | Who may finish connecting a source                                                                                                                   |
| `app/api/connections/access.test.ts`                           | Status and refresh for every role, with their own session; who may disconnect                                                                        |
| `lib/onboarding/progress.test.ts`                              | Who may save onboarding, and which columns                                                                                                           |
| `lib/nova/deps-access.test.ts`, `app/api/memory/route.test.ts` | Chats, thumbs and memories by role                                                                                                                   |
| `lib/invites/send.test.ts`                                     | Who may send which invite                                                                                                                            |
| `lib/auth/roles.db.test.ts` (CI only, `test:roles`)            | An owner, CFO, member, viewer and staff member signed in for real, on a real database: every use above, and a new client from invite to open company |
| `packages/config/src/walls.test.mjs` (rule 7)                  | The list catches a new use                                                                                                                           |
