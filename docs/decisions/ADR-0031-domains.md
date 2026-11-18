# ADR-0031 · Domains: stratiqai.ai and app.stratiqai.ai

- **Plan ID:** DEC-17
- **Status:** Open: needs the owner
- **Date:** 19 Nov 2026 (recorded)
- **Decide by / confirmed in:** W1 (block W1.2.4)

## Context

The website and the app are separate ([ADR-0005](ADR-0005-one-app-one-login.md)) and each needs an address. We do not yet know who controls DNS for stratiqai.ai.

## Decision

Proposed: stratiqai.ai for the site and app.stratiqai.ai for the app. It stays open until the owner confirms who controls DNS and that the subdomain can be added.

Tonight, locally: the site runs on port 3001 and the app on port 3000.

## Why

- The site keeps the address people already know.
- An `app.` subdomain is the usual home for a logged-in product.

## Consequences

- No domains, DNS changes or deploys tonight.
- Production is planned at app.stratiqai.ai (S16).
- The site launch (W3) depends on the owner's DNS.

## Follow-ups

- Ask the owner about DNS and who owns the Framer site ([owner-questions.md](owner-questions.md), question 2).
