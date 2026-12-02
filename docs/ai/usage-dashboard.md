# Nova usage dashboard (parked)

**Status:** parked. Built on 30 Nov 2026 at Anshuman's request, outside the sprint plan. It waits on a `parked/*` branch until Arnav decides whether it joins a sprint and how it should look ([ADR-0036](../decisions/ADR-0036-arnav-directs-the-frontend.md)).

## What it is

**Settings → Nova usage** (`/settings/nova-usage`): this month's questions to Nova (a UTC month, the same month the allowance uses).

- **This month's AI allowance:** spend so far against the company's $20 a month (`DEFAULT_NOVA_LIMITS`, S11.5.2), with a meter that turns amber at 70% and red at 90%.
- **Four tiles:** questions; share of answers the number checker passed first time; typical (median) time to answer; answers written by the free stand-in.
- **Questions each day**, **How sure Nova was** (High, Medium, Low, S11.8.2), **By person** (owners and admins only) and **By AI model**.

## Where the numbers come from

- `nova_usage` and `conversation_messages` (migration `nova_conversations`, S11.5.1), read with the signed-in person's client, so the tables' policies decide what comes back: a person sees their own questions; an owner or admin sees the company's. Answers in deleted (hidden) chats drop out of an admin's quality figures; their costs stay.
- Reads: `novaUsageReads` in `packages/db/src/conversations/usage.ts` (questions a page of 1,000 at a time, answers by id 100 at a time, only the few answer fields needed).
- Adding up: `summarizeNovaUsage` in `apps/app/src/lib/nova-usage/summary.ts` (pure, unit-tested).
- These are counts of the app's own use, not the company's finances, so ground rule 6 (financial numbers only from a saved engine run) doesn't apply.

## Known limits

- The chat route that writes `nova_usage` isn't wired into the app yet, so the page shows "No questions to Nova yet this month" until it is.
- No database test (pgTAP) is added: the page only reads through the policies pgTAP 0020 already covers.
