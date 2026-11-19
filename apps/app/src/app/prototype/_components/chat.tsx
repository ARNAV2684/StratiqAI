'use client';

import { useState } from 'react';
import { AI_CFO_NAME, Button, Chip, IconButton, StatusPill, useToast } from '@stratiq/ui';
import { sampleConversation, suggestedQuestions } from '../mock-data';
import type { ChatMessage } from '../mock-data';
import { useDrill } from './providers';

const cannedReply = (question: string): ChatMessage => ({
  id: `r${Date.now()}`,
  role: 'assistant',
  text: `Prototype only: this is a scripted reply to "${question}". In the real app the ${AI_CFO_NAME} answers from your latest saved run, every number is checked before you see it, and each figure links to the rows behind it.`,
  footer: 'Data as of 31 Oct 2026 · Run #R-0412',
});

export interface ChatThreadProps {
  /** Start with the sample conversation, or with an empty chat and suggested questions. */
  start?: 'sample' | 'empty';
  /** A question to put in the composer ("Ask about this"). Give the thread a `key` to reset it. */
  prefill?: string;
  /** Heading level context: the panel is tighter than the full page. */
  compact?: boolean;
}

/** The AI CFO conversation: messages with source chips, memory chips, "data as of", feedback, and a composer. */
export function ChatThread({ start = 'sample', prefill = '', compact }: ChatThreadProps) {
  const { openDrill } = useDrill();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>(start === 'sample' ? sampleConversation : []);
  const [draft, setDraft] = useState(prefill);

  const send = (text: string) => {
    const question = text.trim();
    if (!question) return;
    setMessages((list) => [
      ...list,
      { id: `q${Date.now()}`, role: 'founder', text: question },
      cannedReply(question),
    ]);
    setDraft('');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ol
        className="flex flex-1 flex-col gap-4 overflow-y-auto"
        aria-label={`Conversation with the ${AI_CFO_NAME}`}
        style={{ minHeight: compact ? 160 : 240 }}
      >
        {messages.length === 0 ? (
          <li>
            <p className="sq-muted sq-small" style={{ marginBottom: 'var(--sq-space-2)' }}>
              Ask anything about your numbers. Some ideas from your latest run:
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedQuestions.map((q) => (
                <Chip key={q} onClick={() => send(q)}>
                  {q}
                </Chip>
              ))}
            </div>
          </li>
        ) : null}
        {messages.map((m) => (
          <li
            key={m.id}
            className={m.role === 'founder' ? 'self-end' : 'self-start'}
            style={{ maxWidth: compact ? '100%' : '46rem' }}
          >
            <div
              style={{
                padding: 'var(--sq-space-3) var(--sq-space-4)',
                borderRadius: 'var(--sq-radius-lg)',
                border: '1px solid var(--sq-color-border)',
                background: m.role === 'founder' ? 'var(--sq-color-accent-soft)' : 'var(--sq-color-surface)',
              }}
            >
              <p className="sq-small" style={{ fontWeight: 'var(--sq-weight-bold)' }}>
                {m.role === 'founder' ? 'You' : AI_CFO_NAME}
              </p>
              {m.customScenario ? <StatusPill tone="warn">Custom scenario</StatusPill> : null}
              <p data-sq-number="">{m.text}</p>
              {m.sources || m.memories ? (
                <div className="flex flex-wrap gap-2" style={{ marginTop: 'var(--sq-space-2)' }}>
                  {m.sources?.map((s) => (
                    <Chip key={s.label} icon="history" srPrefix="Source" onClick={() => openDrill(s.drill)}>
                      {s.label}
                    </Chip>
                  ))}
                  {m.memories?.map((mem) => (
                    <Chip
                      key={mem}
                      icon="info"
                      srPrefix="Memory"
                      onClick={() =>
                        toast('Prototype: this opens the memory in "What I remember".', { tone: 'info' })
                      }
                    >
                      {mem}
                    </Chip>
                  ))}
                </div>
              ) : null}
              {m.role === 'assistant' ? (
                <div className="flex flex-wrap items-center gap-1" style={{ marginTop: 'var(--sq-space-2)' }}>
                  <p className="sq-muted sq-small" style={{ marginRight: 'auto' }}>
                    {m.footer}
                  </p>
                  <IconButton
                    icon="thumbUp"
                    label="Good answer"
                    className="sq-icon-button--sm"
                    onClick={() => toast('Thanks. Feedback saved (prototype).')}
                  />
                  <IconButton
                    icon="thumbDown"
                    label="Bad answer"
                    className="sq-icon-button--sm"
                    onClick={() => toast('Thanks. Tell us what was wrong (prototype).', { tone: 'info' })}
                  />
                  <IconButton
                    icon="copy"
                    label="Copy answer"
                    className="sq-icon-button--sm"
                    onClick={() => toast('Answer copied (prototype).')}
                  />
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <div className="flex-1">
          <label className="sq-sr-only" htmlFor={compact ? 'ask-panel-input' : 'ask-page-input'}>
            Ask the {AI_CFO_NAME} a question
          </label>
          <textarea
            id={compact ? 'ask-panel-input' : 'ask-page-input'}
            className="sq-input"
            rows={2}
            placeholder="Ask about your numbers"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
          />
        </div>
        <Button type="submit" icon="send">
          Ask
        </Button>
      </form>
      <p className="sq-muted sq-small">
        Answers come from your saved numbers, as of 31 Oct 2026. The {AI_CFO_NAME} explains numbers; it never
        makes them up.
      </p>
    </div>
  );
}
