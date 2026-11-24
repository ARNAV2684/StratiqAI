# Architecture

System map, data flow and sequence diagrams (invite, connect, nightly sync, engine run, chat).

Back to the [docs index](../README.md).

## Contents

- [overview.md](overview.md): system map, data flow, repo map, walls, stack.
- [accounts-data-model.md](accounts-data-model.md): companies, people, staff, leads, invites, the audit log and break-glass access.
- [auth-and-sessions.md](auth-and-sessions.md): sign-in, invite and reset links, sessions and route guards.
- [two-stripes.md](two-stripes.md): StratiqAI's billing Stripe and the client's data Stripe, kept apart, and what enforces it (S4.4.5).
- [invite-flow.md](invite-flow.md): from the website form to a signed-in client, step by step, with every email (S3.6.3).
