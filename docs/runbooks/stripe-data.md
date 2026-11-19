# Runbook · Stripe data (reading a client's Stripe)

Back to the [runbooks index](README.md) · design: [connectors](../architecture/connectors.md).

This is the **data** Stripe: reading a company's own Stripe account. It is never the billing Stripe (ADR-0008).

## Rules that never bend

1. **The practice sandbox is read-only.** Only GET requests, only with a `sk_test_` or `rk_test_` key. Never create customers, subscriptions, products, test clocks or webhook endpoints. Never run `stripe trigger` or the Stripe CLI against it.
2. The key lives in `.env.local` as `STRIPE_DATA_SANDBOX_KEY`. Never print it, paste it or commit it.
3. Account IDs and keys go to the secret store only. Logs go through the redacting logger.

## Settings

| Variable                     | What it is                                     | Needed for                |
| ---------------------------- | ---------------------------------------------- | ------------------------- |
| `STRIPE_DATA_SANDBOX_KEY`    | The practice sandbox's test key                | Reading the sandbox today |
| `STRIPE_DATA_WEBHOOK_SECRET` | Signing secret for `/api/webhooks/stripe-data` | Webhook tests             |
| `STRIPE_CONNECT_ENABLED`     | `true` turns one-click on                      | One-click                 |
| `STRIPE_CONNECT_CLIENT_ID`   | The platform's Connect client ID (`ca_…`)      | One-click                 |
| `STRIPE_PLATFORM_SECRET_KEY` | The platform account's test secret key         | One-click                 |

## Testing with the sandbox today (direct key)

One-click cannot be tested live yet: an account cannot connect to itself, and there is no separate StratiqAI platform account. So the sandbox is read with a direct key through the same credentials type. Commands for the recorded fixtures and the end-to-end run are added below as they land.

```bash
node scripts/stripe/inventory.mjs      # what the sandbox holds (GET only)
pnpm --filter @stratiq/connectors test # all connector tests, no network
```

## Testing one-click once a platform account exists (blocked today)

Who unblocks: Arnav or the owner. Steps:

1. Create a new Stripe account for StratiqAI (not the practice sandbox). Stay in test mode.
2. Settings → Connect → turn on OAuth for Standard accounts. Add the redirect `http://localhost:3000/api/connect/stripe/callback`.
3. Put the test client ID and the platform's test secret key into `..\.secrets\local.env` as `STRIPE_CONNECT_CLIENT_ID` and `STRIPE_PLATFORM_SECRET_KEY`, set `STRIPE_CONNECT_ENABLED=true`, and run `pnpm setup:env`.
4. Start the app, open onboarding, click "Connect Stripe", sign in to the **practice sandbox** account and approve.
5. Check, in this order:
   - the address bar on Stripe shows `scope=read_only`;
   - you land back as "Connected";
   - the `connections` row has `status = connected`, a `token_ref` and no account ID;
   - the app log holds no `acct_`, `sk_`, `rk_` or `code=` value (search it);
   - a first load starts and reads invoices, subscriptions and payouts (this confirms the read-only scope is enough);
   - "Disconnect" removes the app from the sandbox's Settings → Connected apps list, and the data stays, marked disconnected.
6. Try the failure paths: press "Cancel" on Stripe (the screen shows "cancelled"); reopen the callback URL after 10 minutes (refused: the state has expired); open the callback URL in another browser (refused: the state belongs to another browser).

## If something goes wrong

| What you see                                               | Likely cause                                                        | What to do                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| "Refusing to use a Stripe key that is not a test-mode key" | A live key in `.env.local`                                          | Replace it with the sandbox test key. V1 never uses live keys            |
| `invalid-state` on the callback                            | The link is older than 10 minutes, or was opened in another browser | Start the connect again                                                  |
| `wrong-scope`                                              | The platform asked for more than read-only                          | Check the authorize URL is built by `buildStripeAuthorizeUrl`            |
| Disconnect says "not revoked at Stripe"                    | Stripe was unreachable                                              | Our side is disconnected. Remove the app in Stripe's dashboard to finish |
