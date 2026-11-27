# ADR-0021 · Connection tokens: Supabase Vault behind a "secret store" interface

- **Plan ID:** DEC-07
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S1

## Context

QuickBooks and Stripe connection tokens give access to a company's books. They must never be stored in plain text. The choices were Supabase Vault or encryption done in the app.

## Decision

Connection tokens are stored in Supabase Vault. All code reaches them through a small "secret store" interface, so app-level encryption can replace Vault later without touching the connectors.

## Why

- Vault comes with Supabase, so there is no extra service.
- The interface keeps the choice reversible if a blocker turns up.

## Consequences

- Tokens never appear in logs or in the browser (S6.1.2).
- Only the secret store reads and writes tokens.
- S14.2.1 adds a key-rotation runbook and rehearses it.

## Follow-ups

- Confirm in S1 once Vault has been proven on the local stack.
- 27 Nov 2026 (S6 chunk C): Vault is in use. Secrets are stored and read through `connection_secret_put`, `_get` and `_delete`, which only the server's key may call; pgTAP `0014_connector_stores` proves it on CI's stack, and the migration is in the cloud.
