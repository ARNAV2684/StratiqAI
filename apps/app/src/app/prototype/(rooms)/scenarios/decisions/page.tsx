'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card, Chip, EmptyState, Page, StatusPill, formatDate } from '@stratiq/ui';
import { decisions } from '../../../mock-data';
import type { DecisionEvent } from '../../../mock-data';
import { RoomHeader } from '../../../_components/rooms-shell';

const types: DecisionEvent['type'][] = ['Assumptions', 'Dismissals', 'Confirmations'];
const tone = { Assumptions: 'info', Dismissals: 'warn', Confirmations: 'good' } as const;

export default function DecisionsPage() {
  const [active, setActive] = useState<DecisionEvent['type'][]>([]);
  const shown = decisions.filter((d) => active.length === 0 || active.includes(d.type));

  return (
    <Page narrow>
      <RoomHeader
        title="Decisions history"
        description="Every change and dismissal: who made it, when and why. Nothing is ever overwritten."
        noRange
        eyebrow={
          <Link className="sq-link" href="/prototype/scenarios">
            ← Scenarios
          </Link>
        }
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter decisions">
        {types.map((t) => (
          <Chip
            key={t}
            selected={active.includes(t)}
            onClick={() =>
              setActive((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]))
            }
          >
            {t}
          </Chip>
        ))}
      </div>
      {shown.length === 0 ? (
        <EmptyState title="No decisions match">Clear a filter to see more.</EmptyState>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Decisions, newest first">
          {shown.map((d) => (
            <li key={d.id}>
              <Card level={3}>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={tone[d.type]}>{d.type}</StatusPill>
                  <span className="sq-muted sq-small">
                    {formatDate(d.date)} · {d.who}
                  </span>
                </div>
                <p
                  style={{ marginTop: 'var(--sq-space-2)', fontWeight: 'var(--sq-weight-medium)' }}
                  data-sq-number=""
                >
                  {d.what}
                </p>
                <p className="sq-small">Why: “{d.why}”</p>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}
