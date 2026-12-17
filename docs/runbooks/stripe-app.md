# Runbook · One-click Stripe through the StratiqAI Stripe App

Decision: [ADR-0103](../decisions/ADR-0103-stripe-app-oauth.md). Code: `packages/connectors/src/stripe-data/app-oauth.ts`, `apps/app/src/lib/stripe-data/connect.ts`, `apps/app/src/app/api/connect/stripe/{start,callback}`.

## Settings (in `..\.secrets\local.env`, copied by `pnpm setup:env`)

| Name                                                        | What                                                                                                       |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `STRIPE_APP_ENABLED`                                        | `true` shows **Connect Stripe** on Connections                                                             |
| `STRIPE_APP_MODE`                                           | `sandbox` (default), `test`, or `live` (only with `STRIPE_APP_ALLOW_LIVE=true`)                            |
| `STRIPE_APP_AUTHORIZE_URL`                                  | The app's install link without its query: `https://marketplace.stripe.com/oauth/v2/chnlink_…/authorize`    |
| `STRIPE_APP_CLIENT_ID_SANDBOX`, `STRIPE_APP_CLIENT_ID_TEST` | The `ca_…` of each link (not secret)                                                                       |
| `STRIPE_APP_SANDBOX_KEY`                                    | The app's **managed sandbox** key (Integrations → sandbox `stratiqai-financial-intelligence`). Server only |
| `STRIPE_APP_TEST_KEY`                                       | The developer account's test-mode key, `rk_test_…` with Write on "Connect OAuth". Server only              |
| `STRIPE_APP_ALLOW_LIVE`                                     | `true` allows a founder's **live** Stripe (read-only). Off by default (Arnav, 17 Dec 2026)                 |
| `STRIPE_APP_CLIENT_ID_LIVE`, `STRIPE_APP_LIVE_KEY`          | The live link's `ca_…`, and the Integrations **live** key (`rk_live_…`, Write on Connect OAuth)            |

Check a key without connecting anything: `POST https://api.stripe.com/v1/oauth/token` with `grant_type=authorization_code&code=ac_not_a_real_code`. `invalid_grant` means the key and its permission are right; `invalid_client` means the key lacks Write on Connect OAuth. (Done 15 Dec 2026 for the sandbox key: `invalid_grant`.)

## Upload version 0.0.2 (Arnav or the owner, once)

0.0.1 allows only `https://api.stratiqai.ai/integrations/stripe/callback`, so the round trip can't come back to localhost. 0.0.2 adds the local callback **`https://localhost:3000/api/connect/stripe/callback`** and `event_read`. **Uploaded 16 Dec 2026** (`stripe apps upload --live --non-interactive --force --wait`; `--force` only skips the "no functionality yet" warning, as the app has no Dashboard screens). Stripe refuses `http://` addresses (`expect valid HTTPS uri`), so the local app runs on https.

1. Unzip `StratiqAI-Stripe-App.zip` (the owner's Drive folder) and replace its `stripe-app.yaml` with [`stripe-app/stripe-app.yaml`](stripe-app/stripe-app.yaml).
2. In that folder: `stripe login` (choose **StratiqAI — Integrations**), then `stripe apps upload`.
3. Dashboard → Apps → Created apps → StratiqAI → **External test** → set the test version to **0.0.2**. The install links stay the same.
4. Local https: set `APP_URL=https://localhost:3000` in `.env.local` and start the app with `pnpm --filter @stratiq/app exec next dev --port 3000 --experimental-https`.

**0.0.3 (17 Dec 2026)** adds `sandbox_install_compatible: true`, so the sandbox link can install into a sandbox. Set it as the external test version, then copy the managed sandbox's key into `STRIPE_APP_SANDBOX_KEY`.

## Test the live connection (Arnav, 17 Dec 2026)

After the sandbox round trip works:

1. In `..\.secrets\local.env`: `STRIPE_APP_ALLOW_LIVE=true`, `STRIPE_APP_MODE=live`, `STRIPE_APP_CLIENT_ID_LIVE` and `STRIPE_APP_LIVE_KEY` (Integrations → Developers → API keys, live mode: a restricted key with Write on Connect OAuth). Use the External test tab's **live** link for `STRIPE_APP_AUTHORIZE_URL` if it differs. Then `pnpm setup:env` and restart.
2. `/health` shows "LIVE allowed". Connect Stripe → install into **StratiqAI, Inc.** (not Integrations: a publisher can't install its own app).
3. Afterwards: Disconnect, uninstall the app in StratiqAI, Inc.'s Stripe, and set `STRIPE_APP_ALLOW_LIVE=` back to empty. The data read stays in the staging database.

## Test the round trip (local)

1. `pnpm setup:env`, set `APP_URL=https://localhost:3000`, then start the app over https (step 4 above) and the job runner.
2. Sign in as the owner of a test company, open **Connections**, click **Connect Stripe**.
3. On Stripe, pick the sandbox to read and approve. (Installing needs Apps administrator rights there; at most 25 testers.)
4. Back on Connections: "Stripe is connected. Reading your revenue now." and the row moves to **Reading**.
5. After the first load: check the counts against the sandbox. A `403` on a list means the app lacks a permission: add it to the manifest and upload again.
6. Disconnect: the row says to uninstall the app in Stripe → Settings → Installed apps. Uninstalling there sends `account.application.deauthorized`.

## What can go wrong

| Seen                                                | Why                                                   | Do                                                                              |
| --------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| `?stripe=not-set-up`                                | A setting is missing or not a test key                | Check the table above; `/health` shows the line "Stripe one-click (Stripe App)" |
| `?stripe=invalid-state`                             | Link older than 10 minutes, or another browser        | Start again from Connections                                                    |
| Stripe's page says the redirect isn't allowed       | The running version doesn't list this callback        | Upload 0.0.2 and set it as the external test version                            |
| Row says "Stripe stopped letting StratiqAI read it" | The app was uninstalled, or the refresh token expired | Reconnect Stripe                                                                |
