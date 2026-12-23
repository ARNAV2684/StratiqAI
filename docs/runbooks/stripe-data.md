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

One-click cannot be tested live yet: an account cannot connect to itself, and there is no separate StratiqAI platform account. So the sandbox is read with a direct key through the same credentials type.

```bash
node scripts/stripe/inventory.mjs      # what the sandbox holds (GET only)
pnpm --filter @stratiq/connectors test # all connector tests, no network
pnpm --filter @stratiq/jobs test       # the sync steps on a fake Stripe, no network
pnpm stripe:sandbox-sync               # read the sandbox into the test company "Sandbox Co"
```

**`pnpm stripe:sandbox-sync`** (S6 chunk D) runs the same steps as the `stripe-data-sync` job, in one process: it creates the test company **Sandbox Co** once (Arnav, 27 Nov 2026: the sandbox's books stay out of Practice Co), keeps the sandbox key in Vault, then reads. The first run is the first load; later runs catch up from Stripe's events. It writes only to the database in `.env.local` and refuses any company that isn't a test company, and Practice Co by name. It prints counts only.

First run, 27 Nov 2026: 12 customers, 4 products, 4 prices, 12 subscriptions (10 active, 2 cancelled), 12 invoices ($34,000.00 paid), 12 charges, 12 balance transactions ($1,159.60 in fees): the same as the [inventory](../decisions/spikes/S0.5.5-stripe-sandbox-inventory.md). Second run: a catch-up, 0 events, nothing stored twice.

**The jobs** (`packages/jobs/src/functions/stripe-data.ts`), served at `/api/inngest`:

| Job                   | Started by                                            | What it does                                                                                                                                                          |
| --------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stripe-data-sync`    | `stripe-data/sync.requested` { companyId, kind }      | First load (one step per object type, resumable; a long one is split into 2-minute steps) or catch-up, then payouts, then the cleaned rows. One at a time per company |
| `stripe-data-changed` | `stripe-data/changed` { companyId }, from the webhook | Rebuilds the cleaned rows, at most once a minute per company                                                                                                          |
| `stripe-data-nightly` | every hour                                            | Starts the sync of each connected company where it is 2 a.m. locally, then asks for an engine run                                                                     |

The practice sandbox has no webhook endpoint (rule 1), so its changes arrive only through the nightly run and "Refresh now".

## Test-clock history (proposed, waits on Arnav)

Stripe can't back-date objects, but customers created on a **test clock** can start in the past and be moved forward month by month. Stripe leaves test-clock objects out of its plain lists (`GET /v1/customers`, `/v1/subscriptions`, `/v1/invoices` …) unless asked by clock or customer, so the first load and the catch-up never see them.

Every sync now ends its read with a **test-clock pass** (`runStripeTestClockPass`, test mode only): it lists the clocks, then each clock's customers and subscriptions, each of those customers' invoices and charges, and each charge's balance transaction, into the raw store. A live connection skips it. Stripe deletes a clock and its customers 30 days after it is created.

Note: rule 10 of CLAUDE.md (and rule 1 above) still say the practice sandbox is read-only. Writing simulated history into it is Arnav's call.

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

## The Connections page (S6.5, chunk E)

The signed-in Connections page shows the company's Stripe in the "Connected" table: the status chip, "Last synced" (the company's timezone), "Refresh now" at the end of the row, a line with what the last sync did or what is being read, and "Disconnect" for owners and admins, behind a confirm (Arnav, 27 Nov 2026). It reads `GET /api/connections/stripe/status` every 3 seconds while a sync runs. The states and their words: `apps/app/src/lib/stripe-data/status.ts`. To see each state without a connection: `/design/app/connections?stripe=connected` (also `reading`, `refreshing`, `out-of-date`, `disconnected`, `not-connected`).

## The checks (S6.6, chunk F)

**In CI, no network (S6.6.1).** Every push runs these on recorded or made-up data; none reaches Stripe:

| Test                                                | What it proves                                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/connectors/src/stripe-data/*.test.ts`     | The client is GET-only and test-key-only; first load, catch-up, webhook events, disconnect, signature check, redaction (fake Stripe) |
| `packages/connectors/src/stripe-data/clean.test.ts` | Raw → cleaned matches the practice company's answer key row for row, in all ten tables, plus the newer Stripe shape                  |
| `packages/jobs/src/stripe-data/sync.test.ts`        | One whole sync on a fake Stripe: first load, payouts, cleaned rows, catch-up, the 30-day gap                                         |
| `packages/db/src/connectors/stores.db.test.ts`      | The database stores behave like the in-memory ones, on CI's throwaway database                                                       |
| `apps/app/src/lib/stripe-data/*.test.ts`            | The webhook, "Refresh now" and every state of the Connections page's Stripe row                                                      |

**On demand, against the sandbox (S6.6.2).** Run when the Stripe code changes; read only:

1. `pnpm stripe:sandbox-sync`. The first run is the first load; later runs catch up. The counts must match the [inventory](../decisions/spikes/S0.5.5-stripe-sandbox-inventory.md): 12 customers, 4 products, 4 prices, 12 subscriptions, 12 invoices, 12 charges, 12 balance transactions, and no cleaning problems.
2. Run it again. It must say "Catch-up from Stripe's events: ok", and the raw copies must not grow when nothing changed.
3. Compare the MRR inputs with Stripe's Billing overview: [`docs/data/stripe-mrr-reconciliation.md`](../data/stripe-mrr-reconciliation.md).
4. Open `/design/app/connections?stripe=connected` (and the other states) to see the Stripe row.

Two parts of S6's demo can't run on the read-only sandbox:

- "change a subscription, then Refresh now" needs a write;
- the one-click connect needs the platform account.

Both wait for a test account of our own under the StratiqAI platform account (S0.2.2, the owner's).

Last full run: 27 Nov 2026, all four steps passed (first load and catch-up in chunk D; MRR $17,200 = Stripe's $17,200).
