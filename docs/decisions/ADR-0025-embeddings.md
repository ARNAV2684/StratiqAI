# ADR-0025 · Embeddings for memory search

- **Plan ID:** DEC-11
- **Status:** Open: decided in the S12 spike
- **Date:** 19 Nov 2026 (recorded)
- **Decide by / confirmed in:** S12 (block S12.3.1)

## Context

The AI CFO's memory uses pgvector to recall past decisions and context. That needs an embeddings provider. No choice is needed until S12.

## Decision

Not decided yet. The S12 spike compares options on recall quality and cost with our own test set.

Preference going in: an option that runs locally without a paid key, such as Supabase's built-in `gte-small` or a local model, behind an interface so it can be swapped.

## Why

- Memory is built in S12, so choosing now would be a guess.
- A local option fits local first and needs no new account.

## Consequences

- The `vector` extension is enabled from the first migration (S1.2.2).
- Memory code is written against an embeddings interface, not a provider.

## Follow-ups

- Run spike S12.3.1 and update this ADR with the result.
