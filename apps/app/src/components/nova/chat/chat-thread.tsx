'use client';
/**
 * S11.4.1 · One chat with Nova: the questions and answers, the answer arriving as it is checked, and the
 * question box. The drawer and the full "Ask Nova" page both draw it from the shared chat (`ChatProvider`).
 * With nothing asked yet it shows what Nova can do, three suggested questions and, in the drawer, the last
 * three chats with "See all" (Arnav, 2 Dec 2026: "Full page, plus a few in the drawer").
 *
 * S11.4.4, S11.8.5 (chunk H, Arnav, 2 Dec 2026): the suggestions follow the latest run ("What moved, said as a
 * question"), and each named skill asks its question ("Each one asks its question").
 */
import { forwardRef, useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUp, BookmarkPlus, useReducedMotion } from '@stratiq/ui/nova/kit';
import { Figures, hush } from '@stratiq/ui/nova';
import { QUESTION_LIMIT } from '@/lib/nova/limits';
import { FIXED_SUGGESTIONS, suggestedQuestions } from '@/lib/nova/suggestions';
import { SKILLS } from '../console/answers';
import { useAppHref, useMaybeRun } from '../run-context';
import { useChat } from './chat-provider';
import { AnswerActions } from './answer-actions';
import { NovaAnswerCard } from './nova-answer-card';
import { ChatSuggestions } from '../memory/chat-suggestions';
import { SAVE_LABEL, openSaveToMemory } from '../memory/save-to-memory';

/** How many earlier chats the drawer shows (Arnav, 2 Dec 2026). */
export const DRAWER_CHATS = 3;

/**
 * Questions Nova answers today, from the checked numbers (Arnav, 2 Dec 2026: "Swap to questions Nova answers
 * today"), suggested before a company's first run. Once there is one, the suggestions follow it
 * (`suggestedQuestions`, S11.4.4). "Can we afford to hire two engineers?" comes back with the scenario tools.
 */
export const CHAT_SUGGESTED = FIXED_SUGGESTIONS;

/**
 * What Nova can do today, from the design's skills (`SKILLS`): the what-ifs and "What changed" come back once
 * Nova can answer them (Arnav, 2 Dec 2026: "Swap to questions Nova answers today").
 */
export const CHAT_SKILLS = SKILLS.filter((s) => s !== 'What if…' && s !== 'What changed');

/**
 * What pressing a skill does (Arnav, 2 Dec 2026: "Each one asks its question"): "Runway check" asks its
 * question; "Explain this number" writes "Explain " into the box for the founder to finish.
 */
export const SKILL_ACTION: Record<string, { ask: string } | { write: string }> = {
  'Runway check': { ask: FIXED_SUGGESTIONS[0] },
  'Explain this number': { write: 'Explain ' },
};

export const COMPOSER_PLACEHOLDER = 'Ask about your cash, runway, burn or revenue';

/** Where no chat is wired in (the real-run preview). */
export const NO_CHAT_NOTE =
  'This preview doesn’t answer questions. Nova answers on your company’s own pages and on the practice tour.';

export function ChatThread({
  variant,
  onSeeAll,
  onWrite,
}: {
  variant: 'drawer' | 'page';
  onSeeAll?: () => void;
  /** Writes words into the question box, unsent ("Explain this number"). */
  onWrite?: (text: string) => void;
}) {
  const chat = useChat()!;
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const appHref = useAppHref();
  const run = useMaybeRun();
  const suggested = suggestedQuestions(run);
  const last = chat.lines.at(-1);
  const answered = last?.role === 'assistant' && !last.pending && !!last.answer;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [chat.lines, chat.status, reduce]);

  return (
    <div
      ref={scroller}
      className="min-h-0 flex-1 space-y-md overflow-y-auto overflow-x-hidden px-lg py-lg"
      data-slot="chat-thread"
    >
      {chat.lines.length === 0 && (
        <div className="pt-xs">
          <p className="text-xl leading-snug text-ink">
            Hi. Ask me anything about the company’s money. I’ll answer in plain English and show where every
            number comes from.
          </p>
          <ul className="mt-md flex flex-wrap gap-xs" aria-label="What Nova can do">
            {CHAT_SKILLS.map((s) => {
              const act = SKILL_ACTION[s];
              return (
                <li key={s}>
                  {act ? (
                    <button
                      type="button"
                      className="chip chip-reading min-h-[32px] cursor-pointer transition-opacity duration-short hover:opacity-80 disabled:cursor-default disabled:opacity-60"
                      disabled={'ask' in act && chat.busy}
                      onClick={() => ('ask' in act ? chat.ask(act.ask) : onWrite?.(act.write))}
                    >
                      {s}
                    </button>
                  ) : (
                    <span className="chip chip-reading">{s}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <ul className="mt-lg border-t border-rule" aria-label="Suggested questions">
            {suggested.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => chat.ask(s)}
                  disabled={chat.busy}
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
          {variant === 'drawer' && chat.chats.length > 0 && (
            <section className="mt-lg" aria-label="Earlier chats">
              <h3 className="label text-xs">Earlier chats</h3>
              <ul className="mt-2xs">
                {chat.chats.slice(0, DRAWER_CHATS).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="link min-h-[32px] text-left text-sm"
                      onClick={() => void chat.open(c.id)}
                    >
                      <Figures text={c.title} />
                    </button>
                  </li>
                ))}
              </ul>
              <Link href={appHref('/ask')} onClick={onSeeAll} className="link mt-2xs inline-block text-sm">
                See all
              </Link>
            </section>
          )}
        </div>
      )}

      {chat.lines.map((l) =>
        l.role === 'user' ? (
          <div key={l.key} className="flex flex-col items-end gap-3xs">
            <div className="max-w-[85%] whitespace-pre-line rounded-card bg-accent-soft px-md py-sm text-md text-ink">
              {/* The founder's own figures ("$40k") are hidden too when Hide numbers is on. */}
              <Figures text={l.text} />
            </div>
            <button
              type="button"
              className="btn btn-sm btn-quiet inline-flex items-center gap-3xs text-xs text-muted"
              onClick={() => openSaveToMemory(l.text)}
            >
              <BookmarkPlus size={13} aria-hidden="true" /> {SAVE_LABEL}
            </button>
          </div>
        ) : l.error ? (
          <p key={l.key} role="alert" className="panel p-md text-md text-ink-2">
            {l.error}
          </p>
        ) : l.answer ? (
          <NovaAnswerCard
            key={l.key}
            a={l.answer}
            onFollowup={(q) => chat.ask(q)}
            currentAsOf={run?.company.data_as_of ?? null}
            refreshed={!!l.refreshed}
            newerSinceChat={!!l.newerSinceChat}
            actions={
              <AnswerActions
                a={l.answer}
                mode={chat.mode}
                messageId={l.messageId ?? null}
                initial={l.rating ?? null}
              />
            }
          />
        ) : l.text ? (
          // Checked text arriving before the whole answer is ready.
          <article key={l.key} className="panel p-lg text-md text-ink" aria-busy="true">
            <p className="whitespace-pre-line">
              <Figures text={l.text} />
            </p>
          </article>
        ) : (
          l.pending && (
            <p key={l.key} className="text-sm text-muted" role="status">
              {chat.status ?? 'Reading your numbers…'}
            </p>
          )
        ),
      )}
      {/* S12.2.2: "Want me to remember that?": this person's suggestions from this chat, Keep / Edit / No. */}
      {chat.mode === 'member' && (
        <ChatSuggestions
          conversationId={chat.conversationId}
          answered={chat.lines.filter((l) => l.role === 'assistant' && !!l.answer).length}
        />
      )}
      {/* Says, once, that the whole answer is in; the stages are read out by the status line above. */}
      <p className="sr-only" aria-live="polite">
        {answered ? 'Nova has answered.' : ''}
      </p>
    </div>
  );
}

/** The question box under a chat. */
export const ChatComposer = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; footer?: ReactNode }
>(function ChatComposer({ value, onChange, footer }, ref) {
  const chat = useChat()!;
  return (
    <form
      className="border-t border-rule p-md"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim() || chat.busy) return;
        // A question "Ask about this" wrote carries its number, even reworded (S11.4.3).
        chat.ask(value, chat.takeAbout());
        onChange('');
      }}
    >
      <div className="flex items-center gap-xs">
        <input
          ref={ref}
          value={value}
          onChange={(e) => {
            // Typing a follow-up stops Nova reading the last answer aloud (polish, 5 Dec 2026).
            hush();
            if (!e.target.value.trim()) chat.dropAbout();
            onChange(e.target.value);
          }}
          placeholder={COMPOSER_PLACEHOLDER}
          className="field min-h-[40px] flex-1 text-md"
          aria-label="Ask Nova"
          name="question"
          autoComplete="off"
          maxLength={QUESTION_LIMIT}
        />
        <button
          type="submit"
          disabled={!value.trim() || chat.busy}
          className="btn btn-primary min-h-[40px] w-[40px] !px-0"
          aria-label="Send"
        >
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-xs flex flex-wrap items-center justify-between gap-x-md gap-y-2xs">
        <p className="text-xs text-muted">
          Nova reads your numbers. It never changes your books.
          {footer}
        </p>
        {/* Arnav, 8 Dec 2026: anything at all, saved without asking a question; what's typed is carried over. */}
        <button
          type="button"
          className="btn btn-sm btn-quiet inline-flex items-center gap-3xs"
          onClick={() => openSaveToMemory(value)}
        >
          <BookmarkPlus size={14} aria-hidden="true" /> {SAVE_LABEL}
        </button>
      </div>
    </form>
  );
});
