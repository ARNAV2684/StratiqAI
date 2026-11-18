# ADR-0026 · Email: Resend + React Email

- **Plan ID:** DEC-12
- **Status:** Provisional: decided autonomously 19–20 Nov; Arnav to confirm.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S0

## Context

The product sends invites, the daily email and lead alerts. There is no Resend account tonight.

## Decision

Email goes through Resend, with templates written in React Email. The Resend adapter is built but switched off. Tonight, emails go to the local Supabase mail catcher.

## Why

- One provider covers invites, the daily email and lead alerts, and can also serve as Supabase Auth's SMTP.
- Building the adapter now means turning email on later is a setting, not a rebuild.

## Consequences

- The adapter does nothing while its key is empty.
- Local testing reads emails from the mail catcher.

## Follow-ups

- Create the Resend account (block S0.2.8) and switch the adapter on at staging.
