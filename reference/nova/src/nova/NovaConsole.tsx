// "Ask Nova": the conversation drawer. Nova sits in the header (data-nova="console-core") and thinks while it works.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { askNova, SUGGESTED } from './brain';
import AnswerCard from './AnswerCard';
import NovaOrb from './NovaOrb';
import { useNova } from './store';
import { speak } from './voice';

export default function NovaConsole() {
  const { consoleOpen, openConsole, chat, pushChat, setMood, mood, voiceOn } = useNova();
  const reduce = useReducedMotion();
  const [q, setQ] = useState('');
  const [thinking, setThinking] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const ask = useCallback(
    (question: string) => {
      const text = question.trim();
      if (!text) return;
      setQ('');
      pushChat({ from: 'founder', text });
      setThinking(true);
      setMood('thinking');
      setTimeout(() => {
        const a = askNova(text);
        pushChat({ from: 'nova', answer: a });
        setThinking(false);
        setMood('speaking');
        if (voiceOn) speak(a.speak).then(() => useNova.getState().setMood('idle'));
        else setTimeout(() => setMood('idle'), 1500);
      }, 1100);
    },
    [pushChat, setMood, voiceOn],
  );

  // Other parts of the app ask Nova via a window event.
  useEffect(() => {
    const h = (e: Event) => {
      openConsole(true);
      ask((e as CustomEvent<string>).detail);
    };
    window.addEventListener('nova:ask', h);
    return () => window.removeEventListener('nova:ask', h);
  }, [ask, openConsole]);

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
          <motion.div className="no-print fixed inset-0 z-[380] bg-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onClick={() => openConsole(false)} />
          <motion.aside
            className="no-print fixed bottom-0 right-0 top-0 z-modal flex w-full max-w-[560px] flex-col border-l border-rule bg-paper"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            aria-label={`Ask ${BRAND.assistant}`}
          >
            <header className="flex items-center gap-md border-b border-rule py-md pl-lg pr-md">
              <div data-nova="console-core" className="shrink-0">
                <NovaOrb mood={thinking ? 'thinking' : mood} size={64} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl">Ask {BRAND.assistant}</h2>
                <p className="text-sm text-muted" aria-live="polite">
                  {mood === 'thinking' || thinking ? 'Running the numbers…' : 'Answers from your own books, with the math shown'}
                </p>
              </div>
              <button type="button" onClick={() => openConsole(false)} className="icon-btn" aria-label="Close">
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div ref={scroller} className="flex-1 space-y-md overflow-y-auto px-lg py-lg">
              {chat.length === 0 && (
                <div className="pt-xs">
                  <p className="text-xl leading-snug text-ink">
                    Hi {BRAND.founder}. Ask me anything about the company’s money. I’ll answer in plain English and show my math.
                  </p>
                  <ul className="mt-lg border-t border-rule">
                    {SUGGESTED.map((s) => (
                      <li key={s}>
                        <button type="button" onClick={() => ask(s)} className="group flex min-h-[44px] w-full items-center justify-between gap-sm border-b border-rule py-sm text-left text-md text-ink-2 transition-colors duration-short hover:text-ink active:opacity-80">
                          {s}
                          <ArrowUp size={16} aria-hidden="true" className="shrink-0 rotate-45 text-muted transition-colors duration-short group-hover:text-accent" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {chat.map((m) =>
                m.from === 'founder' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-card bg-accent-soft px-md py-sm text-md text-ink">{m.text}</div>
                  </div>
                ) : (
                  <AnswerCard key={m.id} a={m.answer!} onFollowup={ask} />
                ),
              )}
              {thinking && (
                <p className="text-sm text-muted" role="status">
                  Checking cash, payroll and the projection…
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
                  aria-label={`Ask ${BRAND.assistant}`}
                  name="question"
                  autoComplete="off"
                />
                <button type="submit" disabled={!q.trim()} className="btn btn-primary min-h-[40px] w-[40px] !px-0" aria-label="Send">
                  <ArrowUp size={18} aria-hidden="true" />
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
