'use client';

import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { useState } from 'react';
import {
  Button,
  Card,
  Grid,
  Page,
  PageHeader,
  Select,
  StatusPill,
  TextArea,
  formatDate,
  useToast,
} from '@stratiq/ui';
import { leads } from '../../../mock-data';
import type { Lead } from '../../../mock-data';

const leadTone = { New: 'info', Contacted: 'warn', Won: 'good', Lost: 'neutral' } as const;

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const lead = leads.find((l) => l.id === params.id);
  const [status, setStatus] = useState<Lead['status']>(lead?.status ?? 'New');
  const [invited, setInvited] = useState(false);
  if (!lead) notFound();

  const answers: [string, string][] = [
    ['Name', lead.name],
    ['Work email', lead.work_email],
    ['Company', lead.company],
    ['Stage', lead.stage],
    ['Heard about us from', lead.heard_from || 'Not given'],
    ['Biggest challenge', lead.challenge || 'Not given'],
    ['Interested in a letter of intent', lead.loi_interest ? 'Yes' : 'No'],
    ['Plan interest', lead.plan_interest],
  ];

  return (
    <Page>
      <PageHeader
        title={lead.name}
        description={`${lead.company} · received ${formatDate(lead.received)}`}
        eyebrow={
          <Link className="sq-link" href="/prototype/admin/leads">
            ← Leads
          </Link>
        }
        actions={
          <>
            <StatusPill tone={leadTone[status]}>{status}</StatusPill>
            <Button
              disabled={invited}
              icon="send"
              onClick={() => {
                setInvited(true);
                setStatus('Won');
                toast(`Invite sent to ${lead.work_email}. The link lasts 7 days.`);
              }}
            >
              {invited ? 'Invite sent' : 'Send invite'}
            </Button>
          </>
        }
      />
      <Grid columns={2}>
        <Card title="What they told us" description="Their answers on the early-access form.">
          <dl className="grid grid-cols-[minmax(120px,auto)_1fr] gap-x-4 gap-y-2">
            {answers.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="sq-muted sq-small">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Follow-up">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              toast('Saved.');
            }}
          >
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as Lead['status'])}
              options={['New', 'Contacted', 'Won', 'Lost'].map((s) => ({ value: s, label: s }))}
            />
            <TextArea
              label="Notes"
              optional
              defaultValue={lead.notes}
              rows={4}
              hint="Only staff see these notes."
            />
            <div>
              <Button type="submit" variant="secondary">
                Save
              </Button>
            </div>
          </form>
        </Card>
      </Grid>
    </Page>
  );
}
