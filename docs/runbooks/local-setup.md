# Local setup

From a fresh clone to everything running, in under 15 minutes. Most of that is the first Docker download.

## What you need

| Tool            | Version           | Check                           |
| --------------- | ----------------- | ------------------------------- |
| Node            | 22 (see `.nvmrc`) | `node -v`                       |
| pnpm            | 11                | `pnpm -v`                       |
| Docker Desktop  | running           | `docker ps`                     |
| git, GitHub CLI | any recent        | `git --version`, `gh --version` |

Nothing else is installed globally. The Supabase CLI, the Inngest dev server and Playwright are dev dependencies of the repo.

## Steps

```powershell
gh repo clone ARNAV2684/StratiqAI stratiqai-v1
cd stratiqai-v1
pnpm install            # also installs the git hooks
pnpm db:start           # first run downloads the Supabase images (a few minutes)
pnpm setup:env          # writes .env.local from the local stack and ..\.secrets\local.env
pnpm dev                # app, website and job runner
```

`pnpm dev` does the `db:start` and `setup:env` steps itself when they haven't been done.

Then open:

| What                               | Where                                           |
| ---------------------------------- | ----------------------------------------------- |
| Client app                         | http://localhost:3000                           |
| Health of every local service      | http://localhost:3000/health (or `pnpm health`) |
| Main website                       | http://localhost:3001                           |
| Job runner (Inngest dev server)    | http://localhost:8288                           |
| Every local email                  | http://127.0.0.1:54324                          |
| Database browser (Supabase Studio) | http://127.0.0.1:54323                          |

`/health` shows **Up** for each local service. It only answers on a local host (`localhost`, `127.0.0.1`); on any other host the page is a 404 and `/api/health` returns just the overall status. **Off** means an adapter whose key isn't set yet (Stripe one-click, billing, QuickBooks, the AI model, Resend, Sentry, PostHog). Off is not a failure.

## Secrets

- Real keys live outside the repo in `..\.secrets\local.env`. `pnpm setup:env` copies them into `.env.local`, which is gitignored. It never prints a value.
- `.env.example` lists every variable with a comment and no values.
- After adding a key to `..\.secrets\local.env`, run `pnpm setup:env` and restart `pnpm dev`.
- The app refuses to start if a required variable is missing, and names it.

## Everyday commands

| Command                                      | What it does                                                  |
| -------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                                   | Start everything                                              |
| `pnpm health`                                | Print the health table                                        |
| `pnpm test`                                  | Unit tests in every package, plus the hook tests              |
| `pnpm test:rls`                              | Database tests (RLS policies)                                 |
| `pnpm test:e2e`                              | Playwright; reuses `pnpm dev` if it is running                |
| `pnpm lint`                                  | ESLint plus the import walls (two Stripes apart, engine pure) |
| `pnpm typecheck`                             | TypeScript, strict                                            |
| `pnpm format`                                | Prettier                                                      |
| `pnpm build`                                 | Production build of both apps                                 |
| `pnpm db:reset`                              | Rebuild the local database from the migrations and the seed   |
| `pnpm db:types`                              | Regenerate the database types                                 |
| `pnpm db:check-rls`                          | Fail if a table lacks row-level security                      |
| `pnpm webhooks:test billing` / `stripe-data` | Send a locally signed test event to a webhook route           |
| `pnpm db:stop`                               | Stop the local Supabase stack                                 |

More on the database: [`supabase.md`](supabase.md).

## Ports

This project uses **3000** (app), **3001** (website), **8288** (jobs) and **54320–54324** (Supabase local).

Other things on this laptop keep their ports and are never stopped or reused: the old proof of concept's containers on 5433, 9000 and 4566; a native PostgreSQL on 5432; dev servers on 3005, 5173 and 5188; and the stopped `overlap-*` containers.

## Git hooks

`pnpm install` sets up two hooks:

- **pre-commit:** formats staged files and blocks anything shaped like a secret.
- **commit-msg:** the message must start with a block ID (`S1.2.3: …`) or a Conventional Commits type (`fix: …`).

Never bypass them with `--no-verify`.

## When something goes wrong

| Symptom                                               | Fix                                                                              |
| ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| "StratiqAI can't start: the environment is not valid" | Run `pnpm setup:env`. If it still fails, the message names the variable          |
| Port 3000 or 3001 is busy                             | An old dev server is still running. Close it, then `pnpm dev`                    |
| `/health` shows Supabase down                         | `pnpm db:start`; check Docker Desktop is running                                 |
| pnpm asks to approve a build script                   | Add the package to `allowBuilds` in `pnpm-workspace.yaml` with `true` or `false` |
| Database looks wrong                                  | `pnpm db:reset`                                                                  |
