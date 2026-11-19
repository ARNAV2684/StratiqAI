'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AI_CFO_NAME, Button, Card, Page, buttonClass, formatDate } from '@stratiq/ui';
import { conversations, memories } from '../../mock-data';
import { ChatThread } from '../../_components/chat';
import { RoomHeader } from '../../_components/rooms-shell';

export default function AskPage() {
  const [current, setCurrent] = useState<string>(conversations[0].id);

  return (
    <Page>
      <RoomHeader
        title="Ask"
        description={`Ask the ${AI_CFO_NAME} about your numbers. It answers from your saved numbers and remembers your decisions.`}
        noRange
        actions={
          <Link className={buttonClass('secondary')} href="/prototype/ask/memory">
            What I remember
          </Link>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr_280px]">
        <Card level={3} title="Conversations">
          <ul className="flex flex-col gap-1">
            <li>
              <Button variant="secondary" size="sm" onClick={() => setCurrent('new')}>
                New conversation
              </Button>
            </li>
            {conversations.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="sq-nav__link w-full text-left"
                  aria-current={current === c.id ? 'true' : undefined}
                  style={{
                    border: 0,
                    background: current === c.id ? 'var(--sq-color-accent-soft)' : 'transparent',
                    cursor: 'pointer',
                    height: 'auto',
                    padding: 'var(--sq-space-2) var(--sq-space-3)',
                  }}
                  onClick={() => setCurrent(c.id)}
                >
                  <span>
                    {c.title}
                    <span
                      className="sq-muted sq-small block"
                      style={{ fontWeight: 'var(--sq-weight-normal)' }}
                    >
                      {formatDate(c.date)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card
          level={3}
          title={
            current === 'new'
              ? 'New conversation'
              : (conversations.find((c) => c.id === current)?.title ?? '')
          }
        >
          <div className="flex flex-col" style={{ minHeight: '28rem' }}>
            <ChatThread key={current} start={current === conversations[0].id ? 'sample' : 'empty'} />
          </div>
        </Card>
        <Card
          level={3}
          title="What I remember"
          description="Used to make answers more specific. You are in control."
          actions={
            <Link className="sq-link sq-small" href="/prototype/ask/memory">
              Manage
            </Link>
          }
        >
          <ul className="flex flex-col gap-3">
            {memories.slice(0, 3).map((m) => (
              <li key={m.id} className="sq-small">
                <p>{m.text}</p>
                <p className="sq-muted">
                  {m.type} · {formatDate(m.date)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}
