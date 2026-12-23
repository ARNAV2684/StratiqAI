# Replacing a key

How to swap each secret key we use for a new one ("rotating" it) without breaking the app. Security sprint SEC5.D. A person does this, in each service's own dashboard; Claude never sees or types a key.

**When:** the same day if a key reached a commit, a log, a chat, an email or a lost laptop; when someone who knew it leaves; and once a year. If somebody may already have used it, it is also an incident: [incidents.md](incidents.md).

## The usual way: no downtime

1. **Make the new key** in the service's dashboard. Leave the old one alive.
2. **Put it in Vercel:** the project → Settings → Environment Variables. Beta keeps two copies of each key, one for **Production** and one for **Preview**: change both. Vercel doesn't show a stored key again, so paste carefully.
3. **Redeploy:** Deployments → the latest production one → **Redeploy**. A change does nothing until then.
4. **Put it on the laptop:** `..\.secrets\local.env`, then `pnpm setup:env` in the main checkout and each worktree in use.
5. **Check** that the thing it runs still works (last column below), on the new deployment.
6. **Delete the old key** in the dashboard. A key that is replaced but not deleted is still a leaked key.
7. Write the key's name and the date in the private contacts sheet, never here: this repo is public, and a rush of new keys tells a stranger that something happened.

A rollback in Vercel brings back a deployment that still has the **old** key. After a rotation, don't roll back past it: redeploy the older code instead.

## Someone is using it now

Do it in the other order: **delete or expire the old key first**, then steps 1 to 5. What the key runs stops for the ten minutes or so in between, and that is the right trade. For Supabase's secret key the whole app stops, so make the new one first (seconds), delete the old one, then hurry through steps 2 and 3.

## Each key

"Both work" says whether the old and new keys can live side by side.

### The database and sign-in

| Key                                                                                                | Make the new one at                                      | Both work                             | Also                                                                                                                                                                                                                                                                                                                             | Check                                                                 |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `SUPABASE_SECRET_KEY` (`SUPABASE_CLOUD_SECRET_KEY` on the laptop)                                  | Supabase → Settings → API Keys → new secret key          | Yes. Deleting can't be undone         | It opens every company's data, so it goes first in any leak. The `fingerprint` function reads the project's keys from Supabase: if Nova's memory stops recalling after the change, deploy it again ([supabase.md](supabase.md)). Where `OAUTH_STATE_SECRET` is empty, a connect that is half-way through has to be started again | Sign in; `/api/health` says `ok`; keep a memory and ask Nova about it |
| The key that signs sign-ins (Supabase's **JWT signing key**)                                       | Supabase → Settings → JWT signing keys → **Rotate keys** | Yes, until the old one is **revoked** | Rotating alone signs nobody out. **Revoking the old one ends every sign-in made with it**; in an emergency do both, one after the other. Supabase may make you wait about five minutes between the two                                                                                                                           | An old tab asks for sign-in; a new sign-in works                      |
| `PRODUCTION_DB_PASSWORD` (GitHub's `production` environment), `SUPABASE_DB_URL` (local tools only) | Supabase → Database → Settings → reset the password      | No: the old one stops at once         | Nothing in the app uses it. Only the migration job does                                                                                                                                                                                                                                                                          | Run **Production migrations** by hand; approve it                     |
| `SUPABASE_ACCESS_TOKEN` (GitHub's `production` environment)                                        | Supabase → Account → Access tokens                       | Yes                                   | It can manage every project its owner can                                                                                                                                                                                                                                                                                        | The same run                                                          |

### QuickBooks

| Key                                                                   | Make the new one at                                                                                              | Both work                                                  | Also                                                                                                                                                                                             | Check                                                                                    |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `INTUIT_CLIENT_SECRET` (development), `INTUIT_PROD_CLIENT_SECRET`     | developer.intuit.com → My Hub → App dashboard → the app → Keys and credentials                                   | Intuit's pages don't say. **Plan for no**, at a quiet time | Until the new one is in place, syncs fail and try again later. No client has to reconnect because of it: only Intuit saying the client's own approval is gone marks a connection broken (tested) | "Refresh now" on a connected test company. If it fails, reconnect that one company first |
| `INTUIT_WEBHOOK_VERIFIER_TOKEN`, `INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN` | The same app → Webhooks. Intuit's pages don't describe replacing it: ask their support if the page has no button | Plan for no                                                | It only proves that a notice came from Intuit. Notices missed meanwhile are caught by the nightly sync                                                                                           | Change something in the practice QuickBooks; a sync starts within minutes                |

### Stripe

Two accounts that never mix: **data** (reading a client's Stripe) and **billing** (charging our clients).

| Key                                                                    | Make the new one at                                                                                  | Both work                                | Also                                                                                                                                         | Check                                                    |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `STRIPE_APP_SANDBOX_KEY`, `STRIPE_APP_TEST_KEY`, `STRIPE_APP_LIVE_KEY` | The "StratiqAI — Integrations" account, in that mode → API keys → ⋯ → **Rotate key**, pick an expiry | Yes, up to 7 days. "Now" ends it at once | It renews every client's one-click Stripe connection. While it is wrong, syncs fail and try again later; no client has to reconnect (tested) | "Refresh now" on a company connected with one click      |
| `STRIPE_DATA_SANDBOX_KEY`                                              | The practice sandbox account → API keys → Rotate key                                                 | As above                                 | Practice data only                                                                                                                           | "Refresh now" on the practice company                    |
| `STRIPE_PLATFORM_SECRET_KEY`                                           | The Connect platform account → API keys → Rotate key                                                 | As above                                 | Used only where Stripe Connect is on                                                                                                         | Connect and disconnect a test account                    |
| `STRIPE_BILLING_SECRET_KEY`                                            | The billing account → API keys → Rotate key                                                          | As above                                 | Never the same key as a data one: the app refuses to start                                                                                   | Open a test invoice                                      |
| `STRIPE_DATA_WEBHOOK_SECRET`, `STRIPE_BILLING_WEBHOOK_SECRET`          | That account → Workbench → Webhooks → the endpoint → ⋯ → **Roll secret**                             | Yes, for as long as you pick             | Stripe signs with both meanwhile, and we accept either (tested). Each address has its own secret                                             | The endpoint's page shows the next event delivered (200) |

### Nova, email and jobs

| Key                                                    | Make the new one at                                          | Both work              | Also                                                                                                                                                                    | Check                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `ANTHROPIC_API_KEY`, `NOVA_PRACTICE_ANTHROPIC_API_KEY` | platform.claude.com → API keys                               | Yes                    | **Disable** the old one first, then delete it: disabling can be undone. Look at its usage: a stolen key shows up as cost                                                | Ask Nova one question (it costs a few cents)              |
| `ELEVENLABS_API_KEY`                                   | elevenlabs.io → API keys                                     | Yes                    | While it is wrong Nova is silent; answers still show                                                                                                                    | Play one answer                                           |
| `RESEND_API_KEY`                                       | resend.com → API keys                                        | Yes                    | **It lives in one more place:** Supabase → Authentication → Emails → SMTP Settings → password. Miss it, and invites and password resets stop ([emails.md](emails.md))   | Send an invite, and a password reset, to yourself         |
| `INNGEST_SIGNING_KEY`                                  | app.inngest.com → the environment → Signing key → create new | Yes, with the fallback | Before deploying, also set `INNGEST_SIGNING_KEY_FALLBACK` to the **old** key. Deploy, then press **Rotate key** in Inngest, sync the app again, and remove the fallback | The app's page in Inngest says synced; "Refresh now" runs |
| `INNGEST_EVENT_KEY`                                    | app.inngest.com → the environment → Event keys               | Yes                    |                                                                                                                                                                         | "Refresh now" starts a job                                |
| `SENTRY_DSN`                                           | sentry.io → the project → Client keys                        | Yes                    | It can only send errors in, not read them                                                                                                                               | Trigger a test error                                      |

### Two we make ourselves

`OAUTH_STATE_SECRET` signs the trip to QuickBooks or Stripe and back. `LEADS_FORWARD_SECRET` proves that a sign-up form came through our website. This puts a new one on the clipboard without showing it:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

There is no overlap, and it hardly matters: someone who is connecting QuickBooks at that very moment starts again. `LEADS_FORWARD_SECRET` must be the same in the **website's** project and the app's, so change both and redeploy both.

### Clients' own keys

The QuickBooks and Stripe connections in the database's Vault renew themselves, so nobody rotates them. A Stripe key that an owner pasted in by hand is theirs: they make a new one in Stripe, enter it in **Connections**, and delete the old one.

### Not secrets

Anyone may see these, so they are never rotated for a leak: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `STRIPE_BILLING_PUBLISHABLE_KEY` and `NEXT_PUBLIC_POSTHOG_KEY`.

## Our own logins

A key is only as safe as the login that can make a new one. When someone leaves, or a laptop is lost: remove them from each service in [access.md](access.md), end their other sessions there, and check that two-step sign-in is on for everyone who stays. On GitHub also look at **Settings → Developer settings** (tokens), **SSH keys** and **Applications**.

## Drill

Once before the release gate, on beta, then once a year. Do it with `ELEVENLABS_API_KEY`: if it goes wrong, Nova is only silent. Follow "The usual way" from 1 to 7, and time it.

| Date    | Who | Key | Time taken | Anything that wasn't as written |
| ------- | --- | --- | ---------- | ------------------------------- |
| Not yet |     |     |            |                                 |
