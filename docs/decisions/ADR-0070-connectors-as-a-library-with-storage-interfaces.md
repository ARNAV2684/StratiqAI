# ADR-0070 · Connectors are a library with storage interfaces

- **Plan ID:** S6, S7 (connectors lane)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST5). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S6

## Context

During the overnight run one lane owns the local database, every migration, the app routes and the job runner. The connectors lane has none of them, but must build and test the whole of S6 and S7's logic.

## Decision

`packages/connectors` is a library with no database, routes, jobs or environment access. Everything outside is passed in: `FetchLike`, `Clock`, `Sleep`, and the storage interfaces `SecretStore` (with `TokenStore`), `RawStore`, `CleanStore`, `CursorStore`, `SyncLog` and `EventLedger`. Each interface has an in-memory implementation for tests. The lane that owns the database writes the Postgres implementations as thin adapters and calls the library from routes and Inngest functions.

## Why

- Two writers never touch the same files, so the connector logic cannot live in `apps/` or `supabase/`.
- Injected fetch and clock make every path testable with no network and no waiting: retries, resume after a kill, token expiry.
- The interfaces are the contract between the two lanes; they are listed in [`docs/architecture/connectors.md`](../architecture/connectors.md).

## Consequences

- A block whose logic is finished here stays open until its table, route or job is wired ("library done; wiring pending").
- The in-memory stores define the behaviour the Postgres adapters must match (append-only raw records, a unique key that makes doubles impossible, versions instead of overwrites).

## Follow-ups

- The database lane implements the adapters and runs the same store tests against Postgres.
