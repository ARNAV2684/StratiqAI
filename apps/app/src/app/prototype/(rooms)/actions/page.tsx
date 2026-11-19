'use client';

import { useState } from 'react';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Page,
  StatusPill,
  TextArea,
  formatDate,
  useToast,
} from '@stratiq/ui';
import { actionItems } from '../../mock-data';
import type { ActionItem } from '../../mock-data';
import { useDrill } from '../../_components/providers';
import { RoomHeader } from '../../_components/rooms-shell';

const priorityTone = { High: 'bad', Medium: 'warn', Low: 'neutral' } as const;
const priorityOrder = { High: 0, Medium: 1, Low: 2 } as const;
const statuses: ActionItem['status'][] = ['Open', 'Dismissed', 'Resolved'];

export default function ActionsPage() {
  const { openDrill } = useDrill();
  const { toast } = useToast();
  const [items, setItems] = useState(actionItems);
  const [status, setStatus] = useState<ActionItem['status']>('Open');
  const [dismissing, setDismissing] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const shown = items
    .filter((i) => i.status === status)
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  const dismiss = (id: string) => {
    if (reason.trim().length < 3) {
      setError('Say why you are dismissing this. The reason is saved in your Decisions history.');
      return;
    }
    setItems((list) =>
      list.map((i) =>
        i.id === id ? { ...i, status: 'Dismissed', reason: `${reason.trim()} Priya, 19 Nov 2026.` } : i,
      ),
    );
    setDismissing(null);
    setReason('');
    setError('');
    toast('Dismissed. The reason is in your Decisions history.');
  };

  return (
    <Page narrow>
      <RoomHeader
        title="Action required"
        description="Things in your data that need you, most important first."
        noRange
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show items by status">
        {statuses.map((s) => (
          <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>
            {s} ({items.filter((i) => i.status === s).length})
          </Chip>
        ))}
      </div>
      {shown.length === 0 ? (
        <EmptyState
          title={status === 'Open' ? 'Nothing needs you' : `No ${status.toLowerCase()} items`}
          icon="check"
        >
          {status === 'Open'
            ? 'Your data looks clean. We check again after every sync.'
            : 'Items appear here over time.'}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3" aria-label={`${status} items`}>
          {shown.map((item) => (
            <li key={item.id}>
              <Card level={3}>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill
                    tone={priorityTone[item.priority]}
                    icon={item.priority === 'High' ? 'alert' : undefined}
                  >
                    {item.priority}
                  </StatusPill>
                  <h2 style={{ fontWeight: 'var(--sq-weight-bold)' }}>{item.title}</h2>
                </div>
                <p style={{ marginTop: 'var(--sq-space-2)' }} data-sq-number="">
                  {item.message}
                </p>
                <p className="sq-muted sq-small">First seen {formatDate(item.firstSeen)}</p>
                {item.reason ? <p className="sq-small">Reason: “{item.reason}”</p> : null}
                {item.status === 'Open' ? (
                  dismissing === item.id ? (
                    <form
                      className="flex flex-col gap-3"
                      style={{ marginTop: 'var(--sq-space-3)' }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        dismiss(item.id);
                      }}
                    >
                      <TextArea
                        label="Why are you dismissing this?"
                        hint="Required. Saved with who and when."
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        error={error || undefined}
                        rows={2}
                      />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm">
                          Dismiss with this reason
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDismissing(null);
                            setError('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div
                      className="flex flex-wrap items-center gap-2"
                      style={{ marginTop: 'var(--sq-space-3)' }}
                    >
                      {item.drill ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => item.drill && openDrill(item.drill)}
                        >
                          View records<span className="sq-sr-only"> for {item.title}</span>
                        </Button>
                      ) : null}
                      {item.canDismiss ? (
                        <Button variant="ghost" size="sm" onClick={() => setDismissing(item.id)}>
                          Dismiss with a reason<span className="sq-sr-only">: {item.title}</span>
                        </Button>
                      ) : (
                        <span className="sq-muted sq-small">
                          This closes by itself when the problem is fixed.
                        </span>
                      )}
                    </div>
                  )
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
