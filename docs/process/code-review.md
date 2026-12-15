# Code review for security-sensitive changes

Security sprint SEC1.D. Most pull requests merge on green CI. A change to a **security-sensitive path** also needs a second person's review once the rule below is on, because with one engineer a mistake in row-level security, sign-in or the server's master key would otherwise reach `main` unseen.

## Which paths

The list lives in [`.github/CODEOWNERS`](../../.github/CODEOWNERS), with a test (`scripts/ci/codeowners.test.mjs`) that every named path exists and that the key paths are covered:

- the database: migrations, `supabase/config.toml`, the RLS tests, `packages/db`;
- sign-in, the company and the master key: `apps/app/src/lib/auth`, `lib/supabase`, `lib/audit.ts`, `env.ts`, `proxy.ts`, every API route and the admin console;
- connections: `packages/connectors` (tokens, OAuth, webhooks);
- Nova's tools, memory and safety rules;
- CI, the git hooks and `CODEOWNERS` itself.

## The reviewer

Recommended (decision D4, taken 15 Dec 2026): **Tushar** reviews security-sensitive pull requests. Until his GitHub login is in `CODEOWNERS`, the owner listed is Arnav, and the review rule stays off. GitHub doesn't let an author approve their own pull request, so turning it on with Arnav as the only owner would block every merge.

## Turning it on (Arnav, once Tushar has a GitHub login)

1. Invite Tushar to the repo with **write** access (Settings → Collaborators).
2. In `.github/CODEOWNERS`, add his login after `@ARNAV2684` on each line (a pull request; the test keeps it valid).
3. Settings → Branches → `main` → edit the rule: **Require a pull request before merging → Require approvals: 1** and **Require review from Code Owners**. Keep "Do not allow bypassing" on (admins included), as today.

## What the reviewer checks

- Does every server path that uses the master key check the person's company and role itself?
- Does a new table have row-level security and a test that another company can't read it?
- Are secrets kept out of logs, errors, responses and the browser?
- Does the change keep the company from the session, never from the request?
