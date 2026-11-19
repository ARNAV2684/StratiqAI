'use client';

import { useRouter } from 'next/navigation';
import { Banner, Card, DataTable, Page, PageHeader, StatusPill } from '@stratiq/ui';
import type { Column } from '@stratiq/ui';
import { clients } from '../../mock-data';
import type { Client } from '../../mock-data';

const healthTone = { Healthy: 'good', Failing: 'bad', 'Not started': 'neutral' } as const;

const columns: Column<Client>[] = [
  { key: 'company', header: 'Company', value: (r) => r.company, sortable: true },
  { key: 'owner', header: 'Owner', value: (r) => r.owner },
  { key: 'plan', header: 'Plan', value: (r) => r.plan },
  { key: 'onboarding', header: 'Onboarding', value: (r) => r.onboardingSummary },
  {
    key: 'sync',
    header: 'Sync health',
    value: (r) => r.syncHealth,
    render: (r) => <StatusPill tone={healthTone[r.syncHealth]}>{r.syncHealth}</StatusPill>,
  },
  { key: 'lastSync', header: 'Last sync', value: (r) => r.lastSync },
];

export default function ClientsPage() {
  const router = useRouter();
  return (
    <Page>
      <PageHeader title="Clients" description="Every company with an account, and how far along they are." />
      <Banner tone="info">
        This list shows status only. A client&apos;s numbers are not shown to staff.
      </Banner>
      <Card>
        <DataTable
          caption="Clients"
          columns={columns}
          rows={clients}
          getRowId={(r) => r.id}
          searchPlaceholder="Search clients"
          filters={[
            {
              id: 'onboarding',
              label: 'Still onboarding',
              predicate: (r) => !r.onboardingSummary.startsWith('Finished'),
            },
            { id: 'failing', label: 'Sync failing', predicate: (r) => r.syncHealth === 'Failing' },
          ]}
          pageSize={10}
          onRowClick={(r) => router.push(`/prototype/admin/clients/${r.id}`)}
          rowActionLabel={(r) => `${r.company}: open client`}
        />
      </Card>
    </Page>
  );
}
