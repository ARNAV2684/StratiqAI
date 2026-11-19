'use client';

import Link from 'next/link';
import { Banner, Card, Grid, Page, PageHeader } from '@stratiq/ui';
import { clients, invites, leads } from '../mock-data';

const tiles = [
  {
    title: 'Leads',
    href: '/prototype/admin/leads',
    count: leads.filter((l) => l.status === 'New').length,
    line: 'new leads to contact',
  },
  {
    title: 'Clients',
    href: '/prototype/admin/clients',
    count: clients.filter((c) => !c.onboardingSummary.startsWith('Finished')).length,
    line: 'clients still onboarding',
  },
  {
    title: 'Invites',
    href: '/prototype/admin/invites',
    count: invites.filter((i) => i.status === 'Sent').length,
    line: 'invites waiting to be accepted',
  },
  {
    title: 'Sync health',
    href: '/prototype/admin/sync',
    count: clients.filter((c) => c.syncHealth === 'Failing').length,
    line: 'clients with a failing sync',
  },
];

export default function AdminOverviewPage() {
  return (
    <Page>
      <PageHeader
        title="Admin console"
        description="Leads, clients, invites and sync health. For StratiqAI staff."
      />
      <Banner tone="info">
        Staff see status, never a client&apos;s numbers. Cash, revenue and spending stay with the client.
      </Banner>
      <Grid columns={4}>
        {tiles.map((t) => (
          <Card key={t.title} level={3} title={t.title}>
            <p style={{ fontSize: 'var(--sq-text-2xl)', fontWeight: 'var(--sq-weight-bold)' }}>{t.count}</p>
            <p className="sq-muted sq-small">{t.line}</p>
            <Link className="sq-link sq-small" href={t.href}>
              Open {t.title.toLowerCase()}
            </Link>
          </Card>
        ))}
      </Grid>
    </Page>
  );
}
