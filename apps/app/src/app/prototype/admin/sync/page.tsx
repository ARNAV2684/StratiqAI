'use client';

import { useRouter } from 'next/navigation';
import { Card, DataTable, Page, PageHeader, StatusPill } from '@stratiq/ui';
import type { Column } from '@stratiq/ui';
import { clients } from '../../mock-data';
import type { Client } from '../../mock-data';

const healthTone = { Healthy: 'good', Failing: 'bad', 'Not started': 'neutral' } as const;

const columns: Column<Client>[] = [
  { key: 'company', header: 'Company', value: (r) => r.company, sortable: true },
  {
    key: 'health',
    header: 'Sync health',
    value: (r) => r.syncHealth,
    render: (r) => <StatusPill tone={healthTone[r.syncHealth]}>{r.syncHealth}</StatusPill>,
    sortable: true,
  },
  { key: 'quickbooks', header: 'QuickBooks', value: (r) => r.quickbooks },
  { key: 'stripe', header: 'Stripe', value: (r) => r.stripe },
  { key: 'lastSync', header: 'Last sync', value: (r) => r.lastSync },
];

export default function SyncHealthPage() {
  const router = useRouter();
  return (
    <Page>
      <PageHeader
        title="Sync health"
        description="Whether each client's nightly read of QuickBooks and Stripe is working. Every failure also shows the client a High item."
      />
      <Card>
        <DataTable
          caption="Sync health by client"
          columns={columns}
          rows={clients}
          getRowId={(r) => r.id}
          searchPlaceholder="Search clients"
          filters={[
            { id: 'failing', label: 'Failing', predicate: (r) => r.syncHealth === 'Failing' },
            { id: 'healthy', label: 'Healthy', predicate: (r) => r.syncHealth === 'Healthy' },
          ]}
          pageSize={10}
          onRowClick={(r) => router.push(`/prototype/admin/clients/${r.id}`)}
          rowActionLabel={(r) => `${r.company}: open client`}
        />
      </Card>
    </Page>
  );
}
