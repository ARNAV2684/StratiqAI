'use client';

import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { Banner, Button, Card, Grid, Page, PageHeader, StatusPill, Stepper, useToast } from '@stratiq/ui';
import { clients } from '../../../mock-data';

const healthTone = { Healthy: 'good', Failing: 'bad', 'Not started': 'neutral' } as const;
const connectionTone = (state: string) =>
  state === 'Connected' ? 'good' : state === 'Needs attention' ? 'bad' : 'neutral';

export default function ClientDetailPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const client = clients.find((c) => c.id === params.id);
  if (!client) notFound();

  return (
    <Page>
      <PageHeader
        title={client.company}
        description={`${client.owner} · ${client.plan} plan · ${client.team} ${client.team === 1 ? 'person' : 'people'}`}
        eyebrow={
          <Link className="sq-link" href="/prototype/admin/clients">
            ← Clients
          </Link>
        }
        actions={
          <Button
            variant="secondary"
            icon="send"
            onClick={() => toast(`A reminder was sent to ${client.owner}.`)}
          >
            Send a reminder
          </Button>
        }
      />
      <Banner tone="info">
        You can see this client&apos;s status. You cannot see their cash, revenue or spending.
      </Banner>
      <Card title="Onboarding" description={client.onboardingSummary}>
        <Stepper
          label={`Onboarding steps for ${client.company}`}
          steps={client.onboarding.map((s, i) => ({ id: String(i), label: s.step, state: s.state }))}
        />
      </Card>
      <Grid columns={2}>
        <Card title="Connections">
          <ul className="flex flex-col gap-3">
            <li className="flex items-center justify-between gap-2">
              QuickBooks <StatusPill tone={connectionTone(client.quickbooks)}>{client.quickbooks}</StatusPill>
            </li>
            <li className="flex items-center justify-between gap-2">
              Stripe (their own account, read-only){' '}
              <StatusPill tone={connectionTone(client.stripe)}>{client.stripe}</StatusPill>
            </li>
          </ul>
        </Card>
        <Card
          title="Sync health"
          actions={<StatusPill tone={healthTone[client.syncHealth]}>{client.syncHealth}</StatusPill>}
        >
          <p className="sq-small">Last sync: {client.lastSync}</p>
          {client.syncHealth === 'Failing' ? (
            <p className="sq-small" style={{ marginTop: 'var(--sq-space-2)' }}>
              Stripe did not answer at 2:00 am. The client has a High item in Action required. We try again
              tonight.
            </p>
          ) : null}
        </Card>
      </Grid>
    </Page>
  );
}
