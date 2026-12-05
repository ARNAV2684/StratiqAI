# ADR-0025 · Embeddings for memory search

- **Plan ID:** DEC-11
- **Status:** Accepted by Arnav, 3 Dec 2026, after the S12.3.1 test: which helper, "gte-small (Recommended)"; where it runs, "Inside the database's functions (Recommended)". (Open from 19 Nov to 3 Dec.)
- **Date:** 19 Nov 2026 (recorded) · 3 Dec 2026 (decided)
- **Decide by / confirmed in:** S12 (block S12.3.1)

## Context

Nova's memory (S12, [ADR-0095](ADR-0095-memory-kinds.md)) has to find the few memories that matter for a question before answering. Founders don't repeat themselves word for word: "Who backed us early on?" has to find "Fieldstone Ventures led our pre-seed". That needs a meaning fingerprint (an embedding) for each memory and each question, searched with pgvector. The `vector` extension has been on since the first migration (S1.2.2).

On 30 Nov 2026 Arnav chose **"Only the free one"**: a free helper that runs on our side. No paid embeddings, and no founder text sent to an outside company for matching. So DEC-11 became: which free helper, and where it runs.

## The test (S12.3.1, 3 Dec 2026)

Run outside the repo (`..\s12-embeddings-spike\`) on Arnav's laptop. A made-up notebook for the practice company: 60 memories in ADR-0095's six kinds, and 41 founder questions, each with the 1–3 memories a good recall step must bring back. Many of the questions share no words with their memory. Plain word matching (BM25) was the baseline. Three free models ran through Transformers.js 4.3.2 with ONNX Runtime 1.30.0, quantized (q8). Nothing was sent anywhere: the only network traffic was fetching the library and models, on Arnav's yes ("Yes, download them").

| Helper                         | Right memories in the top 5 (recall@5) | A right one in the top 3 | Rank of the first right one (MRR) | Per question | Size  | Fingerprint length |
| ------------------------------ | -------------------------------------- | ------------------------ | --------------------------------- | ------------ | ----- | ------------------ |
| Plain word matching (baseline) | 46%                                    | 49%                      | 0.43                              | under 1 ms   | —     | —                  |
| all-MiniLM-L6-v2               | 83%                                    | 83%                      | 0.79                              | 2 ms         | 24 MB | 384                |
| bge-small-en-v1.5              | 81%                                    | 85%                      | 0.81                              | 4 ms         | 35 MB | 384                |
| **gte-small**                  | **89%**                                | **90%**                  | **0.86**                          | 4 ms         | 35 MB | 384                |

gte-small still missed 7 of 41 questions in part. For example, "Can I afford to hire?" found the hiring plan and the engineer's cost but not the saved what-if, and "How quickly do customers leave us?" missed the churn belief. Each model used about 100 MB of memory once loaded.

**Limits of the test:** one young company's 60 memories, English only, and questions we wrote ourselves. MiniLM and bge are close enough to swap places on another notebook. gte-small's lead of 6–8 points is clearer.

## Decision

1. **The helper is gte-small** (MIT licence): fingerprints of length 384.
2. **It runs inside Supabase's own functions**, where gte-small ships built in (`Supabase.ai.Session('gte-small')`). Memories and questions are both fingerprinted there, by the same model, so the fingerprints always match.
3. **Memory code stays behind an embeddings interface** (`packages/ai/src/memory`), so the helper can be swapped. A swap means re-fingerprinting every stored memory, and a change of length means a new index.

## Why

- gte-small found the right memory most often (89% in the top 5, against 46% for word matching), and it is fast and small.
- Supabase already stores every memory, so founder text goes to no new company for matching. This keeps "Only the free one" literal.
- Nothing new goes into the app. Running the model in our own background jobs would add Transformers.js and ONNX Runtime: about 480 MB installed, with the runtime alone about 300 MB, more than a Vercel function's 250 MB limit.
- Supabase's free tier covers the calls.

## Consequences

- **Chunk A** builds the pgvector index for fingerprints of length 384 (`vector(384)`), on `memories` and on chat summaries (S12.3.2).
- **One small database function** (a Supabase Edge Function running gte-small) turns text into a fingerprint. Deploying it to the cloud project is a cloud change, on Arnav's own yes, with a runbook row. CI and tests use a stand-in fingerprint (no model), behind the same interface.
- **The recall step (chunk C)** adds kind and date filters, and always loads preferences (ADR-0095). Mixing word matching into the ranking is tried there for the misses above.
- **Privacy note (S12.7.3):** the matching step stays with Supabase. Founder text still reaches Anthropic in two places: when memories are used in an answer, and when the capture job reads a chat (S12.2.1).
- Nova's question bank stays on the free stand-in (Arnav, 3 Dec: "Keep free stand-in (Recommended)").

## Follow-ups

- Chunk A: the `vector(384)` index and the embeddings interface.
- The gte-small Edge Function: its own small step after chunk C (Arnav, 4 Dec 2026, multiple choice: "Own small step after C (Recommended)"), deployed on his yes. Chunk C's recall (`packages/ai/src/memory/recall.ts`) ranks by the larger of meaning closeness (the stand-in until then) and shared words, as planned above, and stores no fingerprint until the real helper is on.
- Re-run the notebook test on real (initials-only) memories once early founders use memory, and before any change of helper.

## Built (5 Dec 2026, the gte-small step; no change to this decision)

- `supabase/functions/fingerprint`: the Edge Function, gte-small built into the runtime, no package. Our servers' secret key on `apikey` only; `verify_jwt` is off because `sb_secret_` keys aren't JWTs, and the function checks the key itself, failing closed.
- `gteSmallFingerprinter` behind the existing `Fingerprinter` interface; recall fingerprints the question and up to 31 kept memories with none stored, scores stored ones with `match_memories`, and keeps the fresh ones after the answer. Any failure falls back to the stand-in for the whole question; the two are never compared.
- No migration: chunk A's `vector(384)` column, HNSW index, `match_memories` and the server's fingerprint grant were enough. Only gte-small's fingerprints are ever stored; a `fingerprint_model` column waits for a swap.
- Behind the switch `NOVA_FINGERPRINTER` (`stand-in` by default). The deploy, a smoke call and turning it on are each on Arnav's own yes ([runbook](../runbooks/supabase.md#edge-functions-one-deployed-only-on-arnavs-yes)). Details: [memory-model.md](../ai/memory-model.md#the-gte-small-step-s1232-adr-0025).

## Fix and a risk (5 Dec 2026; no change to this decision)

- **Fix:** the first Sandbox Co question stored no fingerprints. Memory reads leave the `fingerprint` column out, yet a memory's "has one" was read from it, so every memory looked done. Recall now asks the database which kept memories have none (`storedFingerprints().missing`); a memory no longer claims either way. Details: [memory-model.md](../ai/memory-model.md#the-gte-small-step-s1232-adr-0025).
- **Risk:** Supabase's function log says built-in ONNX inference (`Supabase.ai.Session('gte-small')`) "is being considered for deprecation". If it goes, the function fails and recall falls back to the free stand-in for every question (the existing fallback, within 2.5 s): answers keep working, ranking returns to the stand-in's level. The replacement would be gte-small run elsewhere (or another embeddings API), behind the same `Fingerprinter` interface; another model's fingerprints would need the `fingerprint_model` column and a refill. Watch Supabase's changelog; nothing to do now.
