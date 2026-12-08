'use client';
/**
 * S11.4.1 · The full "Ask Nova" page (Arnav, 2 Dec 2026: "\"Ask Nova\" in the side menu" and "Full page, plus a
 * few in the drawer"): the person's own earlier chats on the left, newest first, with New chat and delete
 * (hidden at once, kept 30 days, with Undo); the chat on the right, the same one the drawer shows.
 *
 * The redesign, step 5 (8 Dec 2026): the chat is a dark room in both looks, with Nova's orb over it. The orb shrinks
 * once a chat is on, works while Nova thinks, and is gone with Nova switched off.
 */
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { Trash2, clsx } from '@stratiq/ui/nova/kit';
import { Figures, PageHeader, useNova } from '@stratiq/ui/nova';
import { useChat } from '@/components/nova/chat/chat-provider';
import { ChatComposer, ChatThread, NO_CHAT_NOTE } from '@/components/nova/chat/chat-thread';
import { NOVA_PREFILL, type NovaPrefill } from '@/lib/nova/prefill';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), { ssr: false });

const WHEN = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function AskNova() {
  const chat = useChat();
  const { openConsole, toast, mood, novaOn } = useNova();
  const [q, setQ] = useState('');
  const [deleted, setDeleted] = useState<{ id: string; title: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const undo = useRef<HTMLButtonElement>(null);

  // On this page "Ask about this" writes into this page's box; the drawer stays closed.
  useEffect(() => {
    openConsole(false);
    const h = (e: Event) => {
      setQ((e as CustomEvent<NovaPrefill>).detail.question);
      input.current?.focus();
    };
    window.addEventListener(NOVA_PREFILL, h);
    return () => window.removeEventListener(NOVA_PREFILL, h);
  }, [openConsole]);

  useEffect(() => {
    if (!deleted) return;
    // The deleted chat's button is gone, so focus moves to the "Chat deleted" line and its Undo.
    undo.current?.focus();
    const t = setTimeout(() => setDeleted(null), 8000);
    return () => clearTimeout(t);
  }, [deleted]);

  const header = (
    <PageHeader
      title="Ask Nova"
      sub="Ask about your money in plain English. Every number is checked against your saved data."
    />
  );
  if (!chat)
    return (
      <div className="stack">
        {header}
        <p className="panel p-lg text-md text-ink-2">{NO_CHAT_NOTE}</p>
      </div>
    );

  return (
    <div className="stack">
      {header}
      <div className="ask">
        <nav aria-label="Your chats" className="panel card chats">
          <button
            type="button"
            className="btn mb-sm w-full shrink-0"
            onClick={() => {
              chat.newChat();
              input.current?.focus();
            }}
          >
            New chat
          </button>
          {deleted && (
            <p
              role="status"
              className="mb-sm flex items-center justify-between gap-xs rounded-card bg-paper-3 px-sm py-xs text-sm"
            >
              Chat deleted.
              <button
                ref={undo}
                type="button"
                className="link font-medium"
                onClick={() => {
                  void chat.restore(deleted.id).then((ok) => {
                    if (!ok) toast('Undo didn’t go through, so the chat stays deleted.');
                  });
                  setDeleted(null);
                  input.current?.focus();
                }}
              >
                Undo
              </button>
            </p>
          )}
          {chat.chatsLoaded && chat.chats.length === 0 ? (
            <p className="px-sm py-xs text-sm text-muted">Your chats with Nova will be kept here.</p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {chat.chats.map((c) => {
                const active = c.id === chat.conversationId;
                return (
                  <li key={c.id} className="relative">
                    <button
                      type="button"
                      className="chat-link"
                      onClick={() => void chat.open(c.id)}
                      aria-current={active ? 'true' : undefined}
                    >
                      <span className="line-clamp-2">
                        <Figures text={c.title} />
                      </span>
                      <small>{WHEN.format(new Date(c.lastMessageAt))}</small>
                    </button>
                    <button
                      type="button"
                      className="icon-btn absolute right-2xs top-2xs opacity-60 hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`Delete the chat “${c.title}”`}
                      title="Delete this chat"
                      onClick={async () => {
                        // The chat leaves the list and Undo shows at once; a refused delete puts both back.
                        setDeleted({ id: c.id, title: c.title });
                        if (!(await chat.remove(c.id))) {
                          setDeleted((d) => (d?.id === c.id ? null : d));
                          toast('The chat couldn’t be deleted. Please try again.');
                        }
                      }}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-auto px-sm pt-sm text-xs text-muted">
            Deleted chats are kept for 30 days, then removed.
          </p>
        </nav>

        <section
          aria-label="Chat with Nova"
          className={clsx('panel deep room', chat.lines.length > 0 && 'on')}
        >
          <h2 className="sr-only">Your chat</h2>
          {novaOn && (
            <div className="orb-seat" aria-hidden="true">
              <NovaOrb mood={chat.busy ? 'thinking' : mood} size={chat.lines.length > 0 ? 116 : 260} />
            </div>
          )}
          <ChatThread
            variant="page"
            onWrite={(t) => {
              setQ(t);
              input.current?.focus();
            }}
          />
          <ChatComposer ref={input} variant="page" value={q} onChange={setQ} />
        </section>
      </div>
    </div>
  );
}
