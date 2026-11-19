'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Banner,
  Button,
  Card,
  ConnectButton,
  DataTable,
  Grid,
  Page,
  StatusPill,
  useToast,
} from '@stratiq/ui';
import type { Column, ConnectStatus } from '@stratiq/ui';
import { connections, syncHistory } from '../../mock-data';
import { RoomHeader } from '../../_components/rooms-shell';

type Sync = (typeof syncHistory)[number];
type State = 'Connected' | 'Needs attention' | 'Syncing' | 'Not connected';

const stateTone = {
  Connected: 'good',
  'Needs attention': 'bad',
  Syncing: 'info',
  'Not connected': 'neutral',
} as const;

const syncColumns: Column<Sync>[] = [
  { key: 'when', header: 'When', value: (r) => r.when },
  { key: 'source', header: 'Source', value: (r) => r.source },
  { key: 'trigger', header: 'Started by', value: (r) => r.trigger },
  {
    key: 'result',
    header: 'Result',
    value: (r) => r.result,
    render: (r) => <StatusPill tone={r.result === 'Succeeded' ? 'good' : 'bad'}>{r.result}</StatusPill>,
  },
  { key: 'detail', header: 'What happened', value: (r) => r.detail },
];

export default function ConnectionsPage() {
  const { toast } = useToast();
  const [states, setStates] = useState<Record<string, State>>(
    Object.fromEntries(connections.map((c) => [c.id, c.status])),
  );
  const [connecting, setConnecting] = useState<Record<string, ConnectStatus>>({});

  const set = (id: string, state: State) => setStates((s) => ({ ...s, [id]: state }));
  const refresh = (id: string, name: string) => {
    set(id, 'Syncing');
    setTimeout(() => {
      set(id, 'Connected');
      toast(`${name} is up to date.`);
    }, 1200);
  };

  return (
    <Page>
      <RoomHeader
        title="Connections"
        description="Where your numbers come from. StratiqAI reads your books. It never changes them."
        noRange
      />
      <Grid columns={2}>
        {connections.map((c) => {
          const state = states[c.id] ?? c.status;
          return (
            <Card
              key={c.id}
              title={c.name}
              description={`Feeds: ${c.feeds}`}
              actions={<StatusPill tone={stateTone[state]}>{state}</StatusPill>}
            >
              {state === 'Not connected' ? (
                <div className="flex flex-col items-start gap-3">
                  <p className="sq-small">
                    {c.name} is not connected. The rooms it feeds show a &quot;Connect {c.name}&quot; message
                    until it is.
                  </p>
                  <ConnectButton
                    provider={c.id}
                    status={connecting[c.id] ?? 'idle'}
                    onConnect={() => {
                      setConnecting((s) => ({ ...s, [c.id]: 'connecting' }));
                      setTimeout(() => {
                        setConnecting((s) => ({ ...s, [c.id]: 'idle' }));
                        set(c.id, 'Connected');
                        toast(`${c.name} is connected.`);
                      }, 1200);
                    }}
                  />
                </div>
              ) : (
                <>
                  <dl className="sq-small grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                    <dt className="sq-muted">Account</dt>
                    <dd>{c.account}</dd>
                    <dt className="sq-muted">Last synced</dt>
                    <dd>{c.lastSynced}</dd>
                    <dt className="sq-muted">Access</dt>
                    <dd>Read-only</dd>
                  </dl>
                  {state === 'Needs attention' ? (
                    <div style={{ marginTop: 'var(--sq-space-3)' }}>
                      <Banner tone="error">
                        Last night&apos;s sync failed: {c.name} did not answer. Refresh now, or reconnect if
                        it keeps failing.
                      </Banner>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-2" style={{ marginTop: 'var(--sq-space-4)' }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="sync"
                      busy={state === 'Syncing'}
                      onClick={() => refresh(c.id, c.name)}
                    >
                      Refresh now<span className="sq-sr-only">: {c.name}</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => refresh(c.id, c.name)}>
                      Reconnect<span className="sq-sr-only"> {c.name}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        set(c.id, 'Not connected');
                        toast(`${c.name} is disconnected. Your saved numbers are kept.`, { tone: 'info' });
                      }}
                    >
                      Disconnect<span className="sq-sr-only"> {c.name}</span>
                    </Button>
                  </div>
                </>
              )}
            </Card>
          );
        })}
      </Grid>
      <Banner tone="info">
        Looking for your StratiqAI plan and card? That is separate from these connections. It is under{' '}
        <Link className="sq-link" href="/prototype/settings/billing">
          Settings, Billing
        </Link>
        .
      </Banner>
      <Card
        title="Sync history"
        description="We read your books every night, and whenever you press Refresh now."
      >
        <DataTable
          caption="Sync history"
          columns={syncColumns}
          rows={[...syncHistory]}
          getRowId={(r) => r.id}
          searchable={false}
          filters={[
            { id: 'failed', label: 'Failed', predicate: (r) => r.result === 'Failed' },
            { id: 'qb', label: 'QuickBooks', predicate: (r) => r.source === 'QuickBooks' },
            { id: 'stripe', label: 'Stripe', predicate: (r) => r.source === 'Stripe' },
          ]}
          pageSize={6}
        />
      </Card>
    </Page>
  );
}
