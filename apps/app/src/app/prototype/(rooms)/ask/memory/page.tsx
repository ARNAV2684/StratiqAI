'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AI_CFO_NAME,
  Banner,
  Button,
  Card,
  EmptyState,
  Page,
  StatusPill,
  Toggle,
  formatDate,
  useToast,
} from '@stratiq/ui';
import { memories as initialMemories } from '../../../mock-data';
import type { Memory } from '../../../mock-data';
import { RoomHeader } from '../../../_components/rooms-shell';

const types: Memory['type'][] = ['Decisions', 'Plans', 'Preferences', 'Company facts'];

export default function MemoryPage() {
  const { toast } = useToast();
  const [items, setItems] = useState(initialMemories);
  const [paused, setPaused] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <Page narrow>
      <RoomHeader
        title="What I remember"
        description={`What the ${AI_CFO_NAME} has kept from your decisions and conversations, and where each memory came from.`}
        noRange
        eyebrow={
          <Link className="sq-link" href="/prototype/ask">
            ← Ask
          </Link>
        }
      />
      <Card level={3}>
        <Toggle
          label="Pause memory"
          hint="While paused, nothing new is remembered and answers do not use memories."
          checked={paused}
          onChange={(next) => {
            setPaused(next);
            toast(next ? 'Memory is paused.' : 'Memory is on again.', { tone: 'info' });
          }}
        />
      </Card>
      {paused ? <Banner tone="warn">Memory is paused. Answers use your numbers only.</Banner> : null}
      {items.length === 0 ? (
        <EmptyState title="Nothing remembered yet">
          Memories appear when you save a scenario, dismiss an item with a reason, or tell the {AI_CFO_NAME}{' '}
          about a plan.
        </EmptyState>
      ) : null}
      {types.map((type) => {
        const group = items.filter((m) => m.type === type);
        if (group.length === 0) return null;
        return (
          <section key={type} aria-labelledby={`mem-${type}`} className="flex flex-col gap-3">
            <h2 id={`mem-${type}`} className="sq-heading">
              {type}
            </h2>
            {group.map((m) => (
              <Card key={m.id} level={3}>
                <p style={{ fontWeight: 'var(--sq-weight-medium)' }}>{m.text}</p>
                <p className="sq-muted sq-small">
                  From: {m.from} · {formatDate(m.date)}
                </p>
                {confirming === m.id ? (
                  <div
                    className="flex flex-wrap items-center gap-2"
                    style={{ marginTop: 'var(--sq-space-3)' }}
                  >
                    <StatusPill tone="bad">Forget for good?</StatusPill>
                    <span className="sq-small">This cannot be undone.</span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setItems((list) => list.filter((x) => x.id !== m.id));
                        setConfirming(null);
                        toast('Forgotten. It is gone for good.');
                      }}
                    >
                      Forget
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                      Keep it
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2" style={{ marginTop: 'var(--sq-space-3)' }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        toast('Prototype: editing opens the memory text for changes.', { tone: 'info' })
                      }
                    >
                      Edit<span className="sq-sr-only">: {m.text}</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirming(m.id)}>
                      Forget<span className="sq-sr-only">: {m.text}</span>
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </section>
        );
      })}
    </Page>
  );
}
