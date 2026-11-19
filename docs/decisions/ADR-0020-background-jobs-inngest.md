# ADR-0020 · Background job runner: Inngest

- **Plan ID:** DEC-06
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0

## Context

Nightly syncs and 24-month backfills are too long for one web request. Long backfills can hit serverless time limits. The other options were Vercel Workflow, or Supabase cron with Edge Functions.

## Decision

Background jobs run on Inngest. Locally we use the Inngest dev server on port 8288, with no account. A cloud account is created only when we reach staging.

## Why

- It runs fully on the laptop, which fits local first.
- It has retries, steps and schedules built in, so long jobs can be split into resumable chunks.

## Consequences

- Job code lives in `packages/jobs`: sync, engine runs, checks and emails.
- S1.3.2 proves it with one scheduled hello-world job.
- Port 8288 is added to the list of local ports in use.
- `pg_cron` is not needed for jobs.

## Follow-ups

- Create the Inngest cloud account at staging (S15) and record it in the access register.
