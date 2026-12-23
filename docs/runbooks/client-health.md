# Client health: who needs help, and pausing or closing a client

Back to the [docs index](../README.md). Added 24 Dec 2026 (Arnav: "Need before real clients", "add everything under this"). Everything here is in the admin console and shows status only, never a client's numbers.

## Who needs help

The console's first page opens with **Needs attention**, worst first. It lists:

- **Broken:** a sync that failed or has been running for over 3 hours, data not read for over 36 hours, or a connection QuickBooks or Stripe has ended.
- **Check:** a disconnected source, an approval from Intuit that runs out within 14 days, an invite that ran out or was never sent, or a client who hasn't moved in onboarding for 3 days.
- **Waiting:** a new lead nobody has answered for 3 days.

A paused or closed client is left out. The rules are in `apps/app/src/lib/admin/client-health.ts`.

## One client's data

On the client's page, **Their data** shows each source's state, when it was last read and the last 10 syncs with the reason for any failure.

**Refresh now** (admin and support) starts a sync. It shares the client's own limit: once every 5 minutes, 12 a day. The audit log keeps who asked (`connections.refreshed_by_staff`). "Needs reconnecting" can't be fixed from here: only the client can connect again, on their Connections page.

## Edit, pause, close, reopen

On the client's page, **Manage client** (admin and sales). The audit log keeps each change with the old and new value.

|                                     | Open | Paused | Closed |
| ----------------------------------- | :--: | :----: | :----: |
| Its people can open it              |  ✓   |   ✓    |        |
| Read every night and on each change |  ✓   |        |        |
| Morning email                       |  ✓   |        |        |
| Refresh now                         |  ✓   |   ✓    |        |

- Nothing is deleted, and QuickBooks and Stripe stay connected. To delete a company, see [delete-a-company.md](delete-a-company.md).
- **Reopen** puts the client back where they were: active, in onboarding, or invited. Its data catches up on the next nightly sync, or with Refresh now.
- Closing takes effect on each person's next click. Someone with another company moves to that one; anyone else sees a page saying the account may be closed.
- **The limit:** closing is a lock in our app, not in the database. A person with an open sign-in who calls the database directly could still read their own company's rows. To end that too, remove their membership.
