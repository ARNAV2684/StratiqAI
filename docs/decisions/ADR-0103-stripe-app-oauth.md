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
- Live is off by default: a live link, a live key, or a token Stripe marks `livemode` is refused.
- **Live behind its own switch (Arnav, 17 Dec 2026: "ovveride this rule as we need to check live connection before production").** With `STRIPE_APP_ALLOW_LIVE=true`, `STRIPE_APP_MODE=live`, the live link's client ID and the Integrations account's **live** key (`STRIPE_APP_LIVE_KEY`, `rk_live_…` with Write on Connect OAuth), a founder's live Stripe can be connected and read. Reads stay GET-only. Switching it off pauses a live connection (reads refused; the row is not marked broken). Chosen with it: sandbox round trip first, then live; the live check installs into **StratiqAI, Inc.**; its data lands in the staging database, before the production database the security plan asks for.

## Consequences

- **0.0.3 (17 Dec 2026)** adds `sandbox_install_compatible: true`: without it the sandbox link offers no sandbox ("Switch to a sandbox to install this app"). Sandbox installs then swap codes with the app's **managed sandbox** key (the sandbox Stripe creates in Integrations, named after the app ID), not another sandbox's key.
- One mode at a time: the token key comes from `STRIPE_APP_MODE`, so a connection made in one mode refreshes only while that mode is set.
- Local testing needs app version **0.0.2** with `https://localhost:3000/api/connect/stripe/callback` among `allowed_redirect_uris` (`docs/runbooks/stripe-app/stripe-app.yaml`; Stripe refuses `http://`). Uploaded 16 Dec 2026 on Arnav's word ("logged in, run the upload"); the local app runs over https.
- The manifest lacks `event_read`, which the nightly catch-up uses (events list). Added in the 0.0.2 draft. Listing balance transactions is not clearly covered by any listed permission; checked on the first install.
- Reconnecting **another** account clears the company's Stripe cursors, so the new account's 24 months load from the start.
