# ADR-0103 · One-click Stripe goes through the StratiqAI Stripe App (OAuth)

- **Status:** Proposed. Arnav pointed to the owner's handover on 15 Dec 2026 ("this is a handover anshuman gave check and deep analysis this too") and chose "New app version 0.0.2 (Recommended)" for local testing. It becomes Accepted only on his word in chat, quoted here.
- **Date:** 15 Dec 2026
- **Replaces:** the method choice of [ADR-0022](ADR-0022-stripe-one-click-method.md) (Connect OAuth, `read_only`). The Connect code stays, unused, behind `STRIPE_CONNECT_ENABLED`.
- **Analysis:** `master-plan\STRIPE-APP-HANDOVER.md`

## Context

On 1 Dec 2026 the owner's team set up one-click Stripe as a **Stripe App with OAuth**, not Connect: a separate live account "StratiqAI — Integrations" holds the app `stratiqai-financial-intelligence` (v0.0.1, public, external testing on, 12 read permissions). Its billing account stays apart. Our code was built for Connect OAuth.

## Decision

- The founder clicks **Connect Stripe**, lands on the app's install link (`marketplace.stripe.com/oauth/v2/…/authorize`, with `client_id`, `redirect_uri` and our signed `state`), approves, and comes back to `/api/connect/stripe/callback`.
- The code is swapped at `POST api.stripe.com/v1/oauth/token`, authenticated with the developer account's key **for that link's mode** (sandbox or test; a restricted key with Write on "Connect OAuth").
- We keep the **access token (1 hour)** and the **refresh token (1 year, replaced on every refresh)** in Vault, with the account ID. The row keeps only a fingerprint (`external_account_hash`) and `method = oauth`.
- Reads use the access token as the API key. Before each sync step the token is refreshed if it has under 5 minutes left, under a lock per company; the new pair is saved before it is used.
- Stripe says the approval is gone (`invalid_grant`): the connection is marked `error` and the row offers **Reconnect Stripe**. An outage is not "gone".
- Disconnect deletes our tokens and tells the founder to uninstall the app in Stripe (no revoke call is documented). Stripe's `account.application.deauthorized` already marks the connection disconnected.
- V1 refuses live: a live link, a live key, or a token Stripe marks `livemode` is never used.

## Consequences

- Local testing needs app version **0.0.2** with `http://localhost:3000/api/connect/stripe/callback` among `allowed_redirect_uris` (draft: `docs/runbooks/stripe-app/stripe-app.yaml`), uploaded by Arnav or the owner with the Stripe CLI.
- The manifest lacks `event_read`, which the nightly catch-up uses (events list). Added in the 0.0.2 draft. Listing balance transactions is not clearly covered by any listed permission; checked on the first install.
- Reconnecting **another** account clears the company's Stripe cursors, so the new account's 24 months load from the start.
