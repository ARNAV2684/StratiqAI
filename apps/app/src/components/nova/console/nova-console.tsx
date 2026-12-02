'use client';
/**
 * "Ask Nova" (S2.2.7), from Nova's console: the conversation drawer, with the orb in its header. From the
 * competitor study: "Numbers as of …" in the header (S2.6.13), the empty state with named skills, suggestions
 * and past chats (S2.6.12), and the ask-only line in the footer (S2.6.14).
 *
 * S11.4.1: the answers are Nova's real, checked answers (`POST /api/nova/ask`), streamed in, from the chat the
 * drawer shares with the full "Ask Nova" page (`ChatProvider`). The header's "Open full page" goes there
 * (Arnav, 2 Dec 2026: "\"Ask Nova\" in the side menu"); the empty drawer lists the last three chats with
 * "See all". On the practice tour it asks the practice company and saves nothing.
 */
import { AnimatePresence, Maximize2, SquarePen, X, motion } from '@stratiq/ui/nova/kit';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { OrbStill, dayLong, useNova } from '@stratiq/ui/nova';
import { NOVA_PREFILL, type NovaPrefill } from '@/lib/nova/prefill';
import { useAppHref, useDataAge, useMaybeRun } from '../run-context';
import { useChat } from '../chat/chat-provider';
import { ChatComposer, ChatThread, NO_CHAT_NOTE } from '../chat/chat-thread';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={56} />,
});

export function NovaConsole() {
  const { consoleOpen, openConsole, mood } = useNova();
  const chat = useChat();
  const run = useMaybeRun();
  const age = useDataAge();
  const params = useSearchParams();
  const path = usePathname() ?? '';
  const appHref = useAppHref();
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const onAskPage = path === appHref('/ask');
  const ask = chat?.ask;

  // Other parts of the app ask Nova through a window event.
  useEffect(() => {
    const h = (e: Event) => {
      openConsole(true);
      ask?.((e as CustomEvent<string>).detail);
    };
    window.addEventListener('nova:ask', h);
    return () => window.removeEventListener('nova:ask', h);
  }, [ask, openConsole]);

  // "Ask about this" on a card (S9.4.2) opens the chat with the question written in, not sent: the founder
  // reads it, changes it if they like, and presses send.
  useEffect(() => {
    const h = (e: Event) => {
      openConsole(true);
      setQ((e as CustomEvent<NovaPrefill>).detail.question);
    };
    window.addEventListener(NOVA_PREFILL, h);
    return () => window.removeEventListener(NOVA_PREFILL, h);
  }, [openConsole]);

  // `?ask=1` on any page opens the drawer (older links; `/ask` itself is the full page since S11.4.1).
  useEffect(() => {
    if (params.get('ask') === '1') openConsole(true);
  }, [params, openConsole]);

  useEffect(() => {
    if (consoleOpen) setTimeout(() => input.current?.focus(), 250);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && consoleOpen && openConsole(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [consoleOpen, openConsole]);

  const thinking = chat?.busy ?? false;

  return (
    <AnimatePresence>
      {consoleOpen && (
        <>
          <motion.div
            className="no-print fixed inset-0 z-[380] bg-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => openConsole(false)}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Ask Nova"
            className="no-print fixed bottom-0 right-0 top-0 z-modal flex w-full max-w-[560px] flex-col border-l border-rule bg-paper"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          >
            <header className="flex items-center gap-md border-b border-rule py-md pl-lg pr-md">
              <div data-nova="console-core" className="shrink-0">
                <NovaOrb mood={thinking ? 'thinking' : mood} size={56} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl">Ask Nova</h2>
                {/* Not a live region: the chat's own status line reads each stage out once. */}
                <p className="text-sm text-muted">
                  {thinking
                    ? (chat?.status ?? 'Reading your numbers…')
                    : (age?.dataAsOf ?? (run ? `Numbers as of ${dayLong(run.company.data_as_of)}` : ''))}
                </p>
              </div>
              {chat && chat.lines.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    chat.newChat();
                    input.current?.focus();
                  }}
                  className="icon-btn"
                  aria-label="New chat"
                  title="New chat"
                >
                  <SquarePen size={18} aria-hidden="true" />
                </button>
              )}
              {chat && !onAskPage && (
                <Link
                  href={appHref('/ask')}
                  onClick={() => openConsole(false)}
                  className="icon-btn"
                  aria-label="Open full page"
                  title="Open full page"
                >
                  <Maximize2 size={18} aria-hidden="true" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => openConsole(false)}
                className="icon-btn"
                aria-label="Close"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            {chat ? (
              <>
                <ChatThread
                  variant="drawer"
                  onSeeAll={() => openConsole(false)}
                  onWrite={(t) => {
                    setQ(t);
                    input.current?.focus();
                  }}
                />
                <ChatComposer ref={input} value={q} onChange={setQ} />
              </>
            ) : (
              <p className="px-lg py-lg text-md text-ink-2">{NO_CHAT_NOTE}</p>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
