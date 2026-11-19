'use client';

import { useRouter } from 'next/navigation';
import { Card, DataTable, Page, PageHeader, StatusPill, formatDate } from '@stratiq/ui';
import type { Column } from '@stratiq/ui';
import { leads } from '../../mock-data';
import type { Lead } from '../../mock-data';

const leadTone = { New: 'info', Contacted: 'warn', Won: 'good', Lost: 'neutral' } as const;

const columns: Column<Lead>[] = [
  { key: 'name', header: 'Name', value: (r) => r.name, sortable: true },
  { key: 'company', header: 'Company', value: (r) => r.company, sortable: true },
  { key: 'stage', header: 'Stage', value: (r) => r.stage },
  { key: 'plan', header: 'Plan interest', value: (r) => r.plan_interest },
  {
    key: 'status',
    header: 'Status',
    value: (r) => r.status,
    render: (r) => <StatusPill tone={leadTone[r.status]}>{r.status}</StatusPill>,
  },
  {
    key: 'received',
    header: 'Received',
    value: (r) => r.received,
    render: (r) => formatDate(r.received),
    sortable: true,
  },
];

export default function LeadsPage() {
  const router = useRouter();
  return (
    <Page>
      <PageHeader title="Leads" description="Everyone who filled in the early-access form on the website." />
      <Card>
        <DataTable
          caption="Leads"
          columns={columns}
          rows={leads}
          getRowId={(r) => r.id}
          searchPlaceholder="Search leads"
          filters={(['New', 'Contacted', 'Won', 'Lost'] as const).map((s) => ({
            id: s,
            label: s,
            predicate: (r: Lead) => r.status === s,
          }))}
          pageSize={10}
          exportFileName="leads-mock"
          onRowClick={(r) => router.push(`/prototype/admin/leads/${r.id}`)}
          rowActionLabel={(r) => `${r.name}: open lead`}
        />
      </Card>
    </Page>
  );
}
