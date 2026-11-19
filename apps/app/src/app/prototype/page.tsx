import Link from 'next/link';
import { Banner, Card, Grid, PRODUCT_NAME, Page, PageHeader } from '@stratiq/ui';

const groups = [
  {
    title: 'Onboarding',
    note: 'Eight steps. Each step has a "show this step as" switch for its skipped and error states.',
    links: [
      ['Set password', '/prototype/onboarding/password'],
      ['Welcome', '/prototype/onboarding/welcome'],
      ['Company details', '/prototype/onboarding/company'],
      ['Plan & card', '/prototype/onboarding/plan'],
      ['Connect QuickBooks', '/prototype/onboarding/quickbooks'],
      ['Connect Stripe', '/prototype/onboarding/stripe'],
      ['Reading your books', '/prototype/onboarding/reading'],
      ['First look', '/prototype/onboarding/first-look'],
    ],
  },
  {
    title: 'The rooms',
    note: 'Click any number to see the rows behind it. Try the date range, "Compare" and "Hide numbers".',
    links: [
      ['Home', '/prototype/home'],
      ['Cash & runway', '/prototype/cash'],
      ['Revenue', '/prototype/revenue'],
      ['Spending', '/prototype/spending'],
      ['Scenarios', '/prototype/scenarios'],
      ['Decisions history', '/prototype/scenarios/decisions'],
      ['Ask', '/prototype/ask'],
      ['What I remember', '/prototype/ask/memory'],
    ],
  },
  {
    title: 'Account',
    note: 'The bottom of the sidebar.',
    links: [
      ['Action required', '/prototype/actions'],
      ['Connections', '/prototype/connections'],
      ['Settings · Company', '/prototype/settings/company'],
      ['Settings · Team', '/prototype/settings/team'],
      ['Settings · Billing', '/prototype/settings/billing'],
      ['Settings · Notifications', '/prototype/settings/notifications'],
    ],
  },
  {
    title: 'Admin console',
    note: 'For StratiqAI staff. No client numbers by default.',
    links: [
      ['Overview', '/prototype/admin'],
      ['Leads', '/prototype/admin/leads'],
      ['Lead detail', '/prototype/admin/leads/l1'],
      ['Clients', '/prototype/admin/clients'],
      ['Client detail', '/prototype/admin/clients/cl1'],
      ['Invites', '/prototype/admin/invites'],
      ['Sync health', '/prototype/admin/sync'],
    ],
  },
] as const;

/** The front door of the prototype: a map of every screen. */
export default function PrototypeIndex() {
  return (
    <div className="sq-standalone sq-shell">
      <Banner tone="practice" className="justify-center">
        Prototype · mock numbers only · provisional design
      </Banner>
      <main>
        <Page>
          <PageHeader
            title={`${PRODUCT_NAME} prototype`}
            description="Every V1 screen, clickable, on mock practice-company numbers (Northwind Labs, a fictional US SaaS company). Nothing here is real or saved."
            actions={
              <Link className="sq-button sq-button--primary" href="/prototype/home">
                Start at Home
              </Link>
            }
          />
          <Grid columns={2}>
            {groups.map((group) => (
              <Card key={group.title} title={group.title} description={group.note}>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {group.links.map(([label, href]) => (
                    <li key={href}>
                      <Link className="sq-link" href={href}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </Grid>
          <p className="sq-muted sq-small">
            The component gallery is at{' '}
            <Link className="sq-link" href="/design">
              /design
            </Link>
            . Screen specs are in docs/design/screens/.
          </p>
        </Page>
      </main>
    </div>
  );
}
