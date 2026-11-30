'use client';
/**
 * "Ask Nova" (S2.2.7), from Nova's console: the conversation drawer, with the orb in its header. UI only:
 * the answers are canned from the run and marked "demo" (`answers.ts`); grounded answers arrive in S11.
 * From the competitor study: "Numbers as of …" in the header (S2.6.13), the empty state with named skills,
 * suggestions and past chats (S2.6.12), and the ask-only line in the footer (S2.6.14).
 *
 * S9 chunk A: the console also opens before a company has a run, and on a real company's run. There the
 * header says the data's age, the practice "earlier chats" are hidden, and every answer is an honest
 * "not yet" (`answers.ts`) until S11.
 */
import { AnimatePresence, motion, useReducedMotion } from '@stratiq/ui/nova/kit';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUp, X } from '@stratiq/ui/nova/kit';
import { OrbStill, dayLong, useNova } from '@stratiq/ui/nova';
import { useDataAge, useMaybeRun } from '../run-context';
import { AnswerCard } from './answer-card';
import { SKILLS, SUGGESTED, answerFor, type Answer } from './answers';
import type { AskAbout as NovaPrefill } from '@/lib/home/cards';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={56} />,
});

interface Message {
  id: number;
  from: 'founder' | 'nova';
  text?: string;
  answer?: Answer;
}

/** Earlier chats (practice), grouped as in the study (S2.6.12). */
const PAST = [
  { when: 'Today', items: ['How long will our money last?'] },
  { when: 'Yesterday', items: ['What changed last month?', 'Can we afford to hire two engineers?'] },
];

export function NovaConsole() {
  const { consoleOpen, openConsole, setMood, mood } = useNova();
  const run = useMaybeRun();
  const age = useDataAge();
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const [chat, setChat] = useState<Message[]>([]);
  const [q, setQ] = useState('');
  const [thinking, setThinking] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const ask = useCallback(
    (question: string) => {
      const text = question.trim();
      if (!text) return;
      setQ('');
      setChat((c) => [...c, { id: c.length + 1, from: 'founder', text }]);
      setThinking(true);
      setMood('thinking');
      setTimeout(() => {
        const a = answerFor(text, run);
        setChat((c) => [...c, { id: c.length + 1, from: 'nova', answer: a }]);
        setThinking(false);
        setMood('speaking');
        setTimeout(() => setMood('idle'), 1500);
      }, 900);
    },
    [run, setMood],
  );

  // Other parts of the app ask Nova through a window event.
  useEffect(() => {
    const h = (e: Event) => {
      openConsole(true);
      ask((e as CustomEvent<string>).detail);
    };
    window.addEventListener('nova:ask', h);
    return () => window.removeEventListener('nova:ask', h);
  }, [ask, openConsole]);

  // "Ask about this" on a card (S9.4.2) opens the chat with the question written in, not sent: the founder
  // reads it, changes it if they like, and presses send. The number it is about (`about`: run, metric, period)
  // rides along on the event for S11, which wires the grounded answer.
  useEffect(() => {
    const h = (e: Event) => {
      openConsole(true);
      setQ((e as CustomEvent<NovaPrefill>).detail.question);
    };
    window.addEventListener('nova:prefill', h);
    return () => window.removeEventListener('nova:prefill', h);
  }, [openConsole]);

  // The old /ask room forwards to ?ask=1.
  useEffect(() => {
    if (params.get('ask') === '1') openConsole(true);
  }, [params, openConsole]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [chat, thinking, reduce]);

  useEffect(() => {
    if (consoleOpen) setTimeout(() => input.current?.focus(), 250);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && consoleOpen && openConsole(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [consoleOpen, openConsole]);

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
                <p className="text-sm text-muted" aria-live="polite">
                  {thinking
                    ? 'Running the numbers…'
                    : (age?.dataAsOf ?? (run ? `Numbers as of ${dayLong(run.company.data_as_of)}` : ''))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openConsole(false)}
                className="icon-btn"
                aria-label="Close"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div ref={scroller} className="flex-1 space-y-md overflow-y-auto px-lg py-lg">
              {chat.length === 0 && (
                <div className="pt-xs">
                  <p className="text-xl leading-snug text-ink">
                    Hi. Ask me anything about the company’s money. I’ll answer in plain English and show my
                    math.
                  </p>
                  <ul className="mt-md flex flex-wrap gap-xs" aria-label="What Nova can do">
                    {SKILLS.map((s) => (
                      <li key={s}>
                        <span className="chip chip-reading">{s}</span>
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-lg border-t border-rule" aria-label="Suggested questions">
                    {SUGGESTED.map((s) => (
                      <li key={s}>
                        <button
                          type="button"
                          onClick={() => ask(s)}
                          className="group flex min-h-[44px] w-full items-center justify-between gap-sm border-b border-rule py-sm text-left text-md text-ink-2 transition-colors duration-short hover:text-ink active:opacity-80"
                        >
                          {s}
                          <ArrowUp
                            size={16}
                            aria-hidden="true"
                            className="shrink-0 rotate-45 text-muted transition-colors duration-short group-hover:text-accent"
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-lg">
                    {(run?.meta.is_mock ? PAST : []).map((g) => (
                      <section key={g.when} className="mt-sm">
                        <h3 className="label text-xs">{g.when}</h3>
                        <ul>
                          {g.items.map((i) => (
                            <li key={i}>
                              <button
                                type="button"
                                className="link min-h-[32px] text-left text-sm"
                                onClick={() => ask(i)}
                              >
                                {i}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                </div>
              )}
              {chat.map((m) =>
                m.from === 'founder' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-card bg-accent-soft px-md py-sm text-md text-ink">
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <AnswerCard key={m.id} a={m.answer!} onFollowup={ask} />
                ),
              )}
              {thinking && (
                <p className="text-sm text-muted" role="status">
                  Checking cash, spending and the forecast…
                </p>
              )}
            </div>

            <form
              className="border-t border-rule p-md"
              onSubmit={(e) => {
                e.preventDefault();
                ask(q);
              }}
            >
              <div className="flex items-center gap-xs">
                <input
                  ref={input}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Can we afford to hire two engineers?"
                  className="field min-h-[40px] flex-1 text-md"
                  aria-label="Ask Nova"
                  name="question"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={!q.trim()}
                  className="btn btn-primary min-h-[40px] w-[40px] !px-0"
                  aria-label="Send"
                >
                  <ArrowUp size={18} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-xs text-xs text-muted">
                Nova reads your numbers. It never changes your books.
              </p>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
