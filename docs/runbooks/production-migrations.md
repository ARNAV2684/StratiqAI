# Production migrations: only through CI

Security sprint SEC1.B. Migrations reach production only through the workflow [`production-migrations.yml`](../../.github/workflows/production-migrations.yml). Nobody runs SQL in production's dashboard or pushes migrations to it from a laptop.

Staging (the cloud project `StratiqAI`) keeps its own flow in [`supabase.md`](supabase.md).

## How it runs

1. A pull request with a migration goes through CI as usual: the throwaway database, `db:check-rls`, the RLS tests and the schema lint.
2. It merges to `main`. CI runs again on `main`.
3. When that CI run passes, **Production migrations** starts by itself. Its first job checks the repository variable `PRODUCTION_PROJECT_REF`. While it is empty, the run says "Production isn't set up yet" and stops, and nobody is asked anything.
4. Once production exists, the second job waits for approval on the GitHub environment **`production`** (required reviewer: Arnav; only protected branches may deploy). Approve it under the run's "Review deployments" button.
5. It checks out **the exact commit CI tested**, installs the Supabase CLI at the version locked in `pnpm-lock.yaml`, links the production project, prints a dry run to the run's summary, then runs `supabase db push`.
6. Runs never overlap and are never cancelled half-way.

You can also start it by hand on `main` (Actions → Production migrations → Run workflow). It still needs the approval.

## Set it up (once, after `production.md`)

A person does these in GitHub → Settings, because they hold production's keys:

| Where                                                  | Name                     | What                                                                |
| ------------------------------------------------------ | ------------------------ | ------------------------------------------------------------------- |
| Settings → Environments → `production` → Secrets       | `SUPABASE_ACCESS_TOKEN`  | A Supabase access token from an account in the company organisation |
| Settings → Environments → `production` → Secrets       | `PRODUCTION_DB_PASSWORD` | The production database password                                    |
| Settings → Secrets and variables → Actions → Variables | `PRODUCTION_PROJECT_REF` | The production project's ref (not a secret). Setting it turns it on |

The `production` environment and its required reviewer were created on 15 Dec 2026. The secrets sit on the environment, so only the approved job can read them, and the job that runs without approval never sees them (a test checks this: `scripts/ci/production-migrations.test.mjs`).

## If a migration fails in production

1. Don't fix it by hand in the dashboard.
2. Read the run's log. If the migration itself is wrong, write a new migration that corrects it, through a pull request, like any other.
3. If data is at risk, follow the restore steps in [`production.md`](production.md) ("Backups and restore").
