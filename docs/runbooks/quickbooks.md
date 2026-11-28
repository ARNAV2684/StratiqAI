# Runbook · QuickBooks (reading a client's QuickBooks Online)

Back to the [runbooks index](README.md) · design: [connectors](../architecture/connectors.md) · spike: [S0.5.2 and S0.5.4](../decisions/spikes/S0.5.2-and-S0.5.4-quickbooks.md).

**Status (27 Nov 2026, S7):** the library is built and tested against fixtures. The Intuit app's **sandbox (development) keys** are now in `...secretslocal.env` (`INTUIT_CLIENT_ID`, `INTUIT_CLIENT_SECRET`). Arnav, 27 Nov: the live "Connect to QuickBooks" is built and tested against the **sandbox** for now; real companies (production keys and Intuit's review, S0.2.5) come in a later version. Connecting means signing in to Intuit in a browser, which Arnav does himself. Steps below marked "once keys exist" become possible in S7 chunk D.

## Settings

| Variable                                   | What it is                                                       |
| ------------------------------------------ | ---------------------------------------------------------------- |
| `INTUIT_CLIENT_ID`, `INTUIT_CLIENT_SECRET` | The Intuit app's development keys                                |
| `INTUIT_WEBHOOK_VERIFIER_TOKEN`            | The verifier token from the app's Webhooks page                  |
| `INTUIT_ENVIRONMENT`                       | `production` for real companies; anything else means the sandbox |

Tokens and the company ID (Intuit calls it the realm ID) are stored only in the secret store. They never appear in a log, a URL we build, or a table.

## Connecting (S7.1)

1. The founder clicks **Connect to QuickBooks**.
2. We send them to Intuit's sign-in page with the scope `com.intuit.quickbooks.accounting` and a signed `state` that expires after 10 minutes.
3. They pick the company and approve. Intuit sends them back with `code`, `state` and `realmId`.
4. We check the `state`, swap the code for tokens, and store the tokens and realm ID in the secret store.

### Tokens

- The **access token** lasts about an hour. The token manager refreshes it five minutes early, by itself.
- The **refresh token** changes over time. Every refresh returns one; **we always save the newest before using the new access token**. Using an old refresh token later would break the connection.
- A refresh token that is never used expires after about 100 days. The nightly sync uses it every day, so this only happens if syncs have been failing. We warn 14 days ahead (a Medium item, "Your QuickBooks connection is about to expire").
- If Intuit rejects the refresh token (the founder disconnected us in QuickBooks, or it expired), the connection is marked **broken**: a High item "QuickBooks needs to be reconnected" appears, the dashboard shows "may be out of date", and the last good data stays.
- An Intuit outage is not "broken". The sync fails, is retried, and the tokens are left alone.

### The button and the wording (Intuit's rules; S7.1.5 belongs to the screens)

Intuit reviews this before it lets real companies connect. To be checked against Intuit's current brand guidelines when the app is created:

- Use Intuit's own **"Connect to QuickBooks"** button image, unchanged: no recolouring, resizing out of proportion, or re-drawing.
- The words are exactly "Connect to QuickBooks". Not "Sign in with", not "Link", not "QBO".
- Write the product name as **QuickBooks** or **QuickBooks Online**, never "Quickbooks" or "QB", and do not use Intuit's logo as our own.
- The app must offer **Disconnect** from inside StratiqAI, and Intuit asks for a launch URL and a disconnect URL on the app's settings page.

### Disconnecting

`disconnectQuickBooks` revokes the refresh token at Intuit, deletes the stored tokens and marks the connection disconnected. The data stays, marked. If Intuit cannot be reached, our side still disconnects.

## Webhooks

Intuit signs each webhook: HMAC-SHA256 of the raw body with the verifier token, base64, in the `intuit-signature` header. `verifyIntuitWebhookSignature` checks it in constant time, on the raw body, before anything is parsed. A webhook only says which records changed; it queues a sync for that company, and the nightly run catches anything a webhook missed.

## Connecting the Intuit sandbox (S7 chunk D)

The sandbox keys are set (27 Nov 2026). The routes are built: `GET /api/connect/quickbooks/start` (owners and admins), `GET /api/connect/quickbooks/callback`, and `POST /api/webhooks/quickbooks`. The `state` is signed with `OAUTH_STATE_SECRET`, or with a secret derived from `SUPABASE_SECRET_KEY` when that is empty, and is tied to the browser by an httpOnly cookie. After a good callback the first load starts as the `quickbooks-sync` job; the nightly job (`quickbooks-nightly`, 2 a.m. in the company's timezone) and Intuit's notifications (`quickbooks-changed`, at most every two minutes) keep it fresh, with the full re-check once a month.

Still needed for the live round trip: the redirect registered on the Intuit app (step 2), a signed-in owner or admin of a test company in the app, and the job runner running (`pnpm dev` starts it).

1. Create an Intuit developer account under the company email and an app with the **Accounting** scope.
2. On the app's development keys, add the redirect `http://localhost:3000/api/connect/quickbooks/callback`.
3. Put the development client ID and secret into `..\.secrets\local.env` as `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET`; run `pnpm setup:env`.
4. Create a US sandbox company.
5. Start the app, click "Connect to QuickBooks", sign in, pick the sandbox company, approve.
6. Check: you land back connected; the `connections` row has a `token_ref` and no token or realm ID; the app log holds no token, code or realm ID.
7. Wait an hour (or shorten the stored expiry) and confirm a sync still works: that is the automatic refresh, and the stored refresh token should have changed.
8. In QuickBooks, disconnect the app. Run a sync: the connection must turn "broken" with a High item, and reconnecting must fix it.
