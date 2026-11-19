# Parallel lanes (overnight run, 19–20 Nov 2026)

Back to the [master plan](README.md) · [how we work](how-we-work.md).

After S1 the work runs in lanes. Each lane is one Claude session in its own git worktree, on its own branches. The main session reviews and merges every pull request. Two writers never touch the same files.

## Rules every lane follows

1. Read `CLAUDE.md`, [`how-we-work.md`](how-we-work.md), [`definition-of-done.md`](definition-of-done.md) and your sprint in this folder before writing code.
2. **Set up:** `pnpm install`, then copy `.env.local` from the main checkout. Never print it, never commit it, never read `..\.secrets\`.
3. **One branch per chunk,** named `s{sprint}-{chunk}-{slug}`. Start the first from `origin/main`. Start each later chunk from your previous chunk's branch, so your PRs stack and merge in order.
4. **One commit per block,** starting with the block ID. The git hooks stay on. Never use `--no-verify`.
5. **Before pushing:** `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and the Playwright or database tests your chunk touches. All of them, every time.
6. **Open one PR per chunk** against `main`, using the PR template: each block done or blocked with the reason, how it was tested, "Docs updated?", "Secrets checked?", and a `Closes #n` line per finished block (find the numbers with `gh issue list --search "S3.2.1 in:title"`). Wait until CI is green and fix it if it is red. **Never merge.** The main session merges.
7. **Blocked blocks:** prepare everything possible, label the issue `blocked` (or `awaiting-sign-off`) with a comment saying what is missing and who provides it, and move on. A blocked block never stops the lane.
8. **Docs with every block.** Update the page the block names and the folder's `README.md` index.
9. **Do not edit** `docs/sprints/PROGRESS.md`, `CHANGELOG.md` or another lane's folders. Keep your own status in `docs/sprints/lanes/<lane>.md`: blocks done, blocks blocked, decisions taken, how to demo.
10. **Decisions:** take the plan's recommendation. Record each new one as an ADR file in `docs/decisions/` within your number range, marked "Provisional: decided autonomously 19–20 Nov; Arnav to confirm." **Never edit `docs/decisions/README.md`:** the main session regenerates that index from the ADR files with `pnpm docs:adr-index`, so parallel branches can't conflict on it.
11. Write files with the editor, not shell heredocs: Git Bash on Windows mangles backslashes and quotes.
12. Next.js here is version 16. When unsure, read `apps/app/node_modules/next/dist/docs/`. Middleware is now called "proxy".

## Things only one lane may do

| Resource | Who | Why |
| --- | --- | --- |
| The local database (`pnpm db:reset`, new migrations, `pnpm db:types`) | The accounts lane only | One local Supabase stack serves every worktree |
| Ports 3000, 3001, 8288 | The accounts lane | Other lanes use the ports in the table below |
| Supabase cloud, GitHub merges, PROGRESS.md, CHANGELOG.md | The main session | One source of truth |

## Lanes

| Lane | Sprints | Folders it owns | Ports |
| --- | --- | --- | --- |
| **website** | W1, W2 | `apps/web/**`, `docs/website/**`, `e2e/web-*.spec.ts` | web 3101 |
| **design** | S2 | `packages/ui/**`, `docs/design/**`, `apps/app/src/app/design/**`, `apps/app/src/app/prototype/**`, `e2e/design-*.spec.ts` | app 3110 |
| **engine** | S5.1, S5.3, S5.4, S5.5, S8 | `packages/engine/**`, `fixtures/**`, `docs/data/**`, `docs/engine/**`, `scripts/fixtures/**` | none |
| **accounts** | S3, S4, then S5.2 | `supabase/**`, `apps/app/src/**` except the design lane's two folders, `packages/billing/**`, `packages/email/**`, `packages/db/**`, `packages/jobs/**`, `docs/api/**`, `docs/security/**`, `docs/architecture/**`, `e2e/app-*.spec.ts` | app 3000, web 3001, jobs 8288 |
| **connectors** | S6, S7 (library parts; no database) | `packages/connectors/**`, `scripts/connectors/**`, `docs/architecture/connectors.md`, `docs/runbooks/quickbooks.md`, `docs/runbooks/stripe-data.md` | 3120–3129 if needed |
| **ai** | S11, S12 (library parts; no database) | `packages/ai/**`, `scripts/ai/**`, `docs/ai/**` | none |

Shared files (`package.json` files, `pnpm-lock.yaml`, `pnpm-workspace.yaml`): change them only to add a dependency you need. The main session resolves lockfile conflicts at merge time.

## ADR number ranges

| Lane | Range |
| --- | --- |
| design | ADR-0040 |
| engine | ADR-0041 to ADR-0059 |
| accounts | ADR-0060 to ADR-0069 |
| connectors | ADR-0070 to ADR-0079 |
| website | ADR-0080 to ADR-0089 |
| ai | ADR-0090 to ADR-0099 |
| main session | ADR-0100 onwards |

## The lead form contract (shared by the website and accounts lanes)

`POST {APP_URL}/api/leads`, JSON body:

| Field | Type | Rule |
| --- | --- | --- |
| `name` | string | required, 2–120 characters |
| `work_email` | string | required, a valid email |
| `company` | string | required, 1–160 characters |
| `stage` | string | required: `pre-seed`, `seed`, `series-a`, `series-b-plus` or `other` |
| `heard_from` | string | optional, up to 200 characters |
| `challenge` | string | optional, up to 2,000 characters |
| `loi_interest` | boolean | optional, default false |
| `plan_interest` | string | optional: `design-partner`, `early-bird` or `standard` |
| `website` | string | honeypot: must be empty or absent |
| `started_at` | number | when the form was first shown, in milliseconds; a submit faster than 2 seconds is treated as a bot |

Answers: `201 {"ok":true}` · `400 {"ok":false,"errors":{"field":"message"}}` · `429 {"ok":false,"error":"Too many requests"}`. A honeypot or timing hit answers `201 {"ok":true}` and stores nothing.

The website never calls this from the browser. Its own route `apps/web/src/app/api/early-access/route.ts` forwards the form to the app server-side, so no CORS is needed.
