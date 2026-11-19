'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Page,
  Select,
  StatusPill,
  Tabs,
  TextField,
  Toggle,
  useToast,
} from '@stratiq/ui';
import { billing, company, notificationSettings, team } from '../../../mock-data';
import { RoomHeader } from '../../../_components/rooms-shell';

const tabIds = ['company', 'team', 'billing', 'notifications'] as const;

function CompanyTab() {
  const { toast } = useToast();
  return (
    <Card level={3} title="Company" description="How your company appears in StratiqAI.">
      <form
        className="flex max-w-xl flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          toast('Company details saved.');
        }}
      >
        <TextField label="Company name" defaultValue={company.name} />
        <TextField label="Legal name" defaultValue={company.legalName} />
        <Select
          label="Fiscal year starts in"
          defaultValue="January"
          options={['January', 'April', 'July', 'October'].map((m) => ({ value: m, label: m }))}
        />
        <Select
          label="Time zone"
          defaultValue={company.timezone}
          options={[
            { value: 'America/New_York', label: 'Eastern Time (New York)' },
            { value: 'America/Chicago', label: 'Central Time (Chicago)' },
            { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
          ]}
        />
        <TextField label="Currency" value="USD" readOnly hint="StratiqAI works in US dollars only for now." />
        <div>
          <Button type="submit">Save changes</Button>
        </div>
      </form>
    </Card>
  );
}

function TeamTab() {
  const { toast } = useToast();
  return (
    <Card
      level={3}
      title="Team"
      description="Who can see Northwind Labs in StratiqAI. Owners manage billing; Admins manage connections; Viewers only look."
      actions={
        <Button
          size="sm"
          onClick={() => toast('Prototype: invite a teammate by email and role.', { tone: 'info' })}
        >
          Invite a teammate
        </Button>
      }
    >
      <ul className="flex flex-col">
        {team.map((member) => (
          <li
            key={member.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3"
            style={{ borderTop: '1px solid var(--sq-color-border)' }}
          >
            <div>
              <p style={{ fontWeight: 'var(--sq-weight-medium)' }}>{member.name}</p>
              <p className="sq-muted sq-small">{member.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill tone={member.status === 'Active' ? 'good' : 'warn'}>{member.status}</StatusPill>
              <StatusPill tone="neutral">{member.role}</StatusPill>
              {member.role === 'Owner' ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toast('Prototype: removing asks you to confirm first.', { tone: 'info' })}
                >
                  Remove<span className="sq-sr-only"> {member.name}</span>
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function BillingTab() {
  const { toast } = useToast();
  return (
    <div className="flex flex-col gap-4">
      <Banner tone="info">
        This is what you pay StratiqAI. It is separate from the Stripe account you connected so we can read
        your revenue.
      </Banner>
      <Card
        level={3}
        title="Your StratiqAI plan"
        actions={<StatusPill tone="info">{billing.status}</StatusPill>}
      >
        <p style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
          {billing.plan} · {billing.price}
        </p>
        <p className="sq-muted sq-small">
          Your team at StratiqAI set this plan with you. To change it, contact us.
        </p>
      </Card>
      <Card level={3} title="Card">
        {billing.card ? (
          <p>{billing.card}</p>
        ) : (
          <EmptyState
            title="No card yet"
            icon="cash"
            action={
              <Button onClick={() => toast('Prototype: a secure card form opens here.', { tone: 'info' })}>
                Add a card
              </Button>
            }
          >
            You skipped the card during setup. Add one before your trial ends on 5 Dec 2026.
          </EmptyState>
        )}
      </Card>
      <Card level={3} title="Invoices from StratiqAI">
        {billing.invoices.length === 0 ? (
          <p className="sq-muted sq-small">No invoices yet. Your first one arrives when the trial ends.</p>
        ) : null}
      </Card>
    </div>
  );
}

function NotificationsTab() {
  const [on, setOn] = useState<Record<string, boolean>>(
    Object.fromEntries(notificationSettings.map((n) => [n.id, n.on])),
  );
  return (
    <Card
      level={3}
      title="Notifications"
      description="Emails StratiqAI sends you. They never include your numbers in the subject line."
    >
      <div className="flex flex-col gap-4">
        {notificationSettings.map((n) => (
          <Toggle
            key={n.id}
            label={n.label}
            hint={n.hint}
            checked={on[n.id] ?? false}
            onChange={(next) => setOn((s) => ({ ...s, [n.id]: next }))}
          />
        ))}
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const params = useParams<{ tab?: string[] }>();
  const router = useRouter();
  const requested = params.tab?.[0];
  const tab = tabIds.find((t) => t === requested) ?? 'company';

  return (
    <Page>
      <RoomHeader
        title="Settings"
        description="Your company, your team, your StratiqAI plan and your emails."
        noRange
      />
      <Tabs
        label="Settings sections"
        value={tab}
        onChange={(id) => router.push(`/prototype/settings/${id}`)}
        tabs={[
          { id: 'company', label: 'Company', content: <CompanyTab /> },
          { id: 'team', label: 'Team', content: <TeamTab /> },
          { id: 'billing', label: 'Billing', content: <BillingTab /> },
          { id: 'notifications', label: 'Notifications', content: <NotificationsTab /> },
        ]}
      />
    </Page>
  );
}
