'use client';
/**
 * "Save to memory" (Arnav, 8 Dec 2026: "anywhere where we are talking to Nova … user can have an option to add
 * anything which he wants to the memory"). One small dialog for the whole app: a box with the words (written in
 * already when they come from a question, an answer or Nova's briefing), which the person can change before saving.
 *
 * Anything may open it with `openSaveToMemory(words)`; the shell draws it once. Saving is `POST /api/memory`, with
 * no model called, so it is free. On the practice tour it opens and saves nothing, like the answer's thumbs.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Modal, dayLong, useNova } from '@stratiq/ui/nova';
import { addMemory } from '@/lib/memory/client';
import { useChat } from '../chat/chat-provider';

/** The database's limit on a memory's words (`BODY_MAX`). */
export const MEMORY_MAX = 1000;
export const SAVE_LABEL = 'Save to memory';
export const PRACTICE_MEMORY = 'Practice tour: nothing is saved to memory here.';

const OPEN = 'nova:remember';
/** Sent once a memory is saved, so the Memory page reads its list again. */
export const REMEMBERED = 'nova:remembered';

/** Opens the dialog with these words in the box. */
export function openSaveToMemory(words = '') {
  window.dispatchEvent(new CustomEvent<string>(OPEN, { detail: words }));
}

/** Words cut to what a memory holds, at a word. */
export function fitMemory(words: string): string {
  const t = words.trim();
  if (t.length <= MEMORY_MAX) return t;
  const cut = t.slice(0, MEMORY_MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * What the box starts with for one of Nova's answers: its first paragraph, with the day its numbers reach when it
 * holds any, so a saved figure always says how old it is.
 */
export function answerMemoryText(a: { text: string; dataAsOf: string | null }): string {
  const first = (a.text.split(/\n{2,}/).find((p) => p.trim()) ?? '').replace(/\*\*(.+?)\*\*/g, '$1').trim();
  const asOf = a.dataAsOf && /\d/.test(first) ? ` (numbers as of ${dayLong(a.dataAsOf)})` : '';
  return fitMemory(first).slice(0, MEMORY_MAX - asOf.length) + asOf;
}

export function SaveToMemory() {
  const chat = useChat();
  const { toast } = useNova();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const practice = chat?.mode === 'practice';

  useEffect(() => {
    const h = (e: Event) => {
      setWords(fitMemory((e as CustomEvent<string>).detail ?? ''));
      setProblem(null);
      setOpen(true);
    };
    window.addEventListener(OPEN, h);
    return () => window.removeEventListener(OPEN, h);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    // After the dialog has taken the focus: straight into the box, at the end of the words.
    const t = setTimeout(() => {
      const el = box.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }, 0);
    // Escape closes this dialog only, not the chat drawer under it.
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', k, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', k, true);
    };
  }, [open, close]);

  // No chat here (the real-run preview): nothing opens it.
  if (!chat) return null;

  const save = async () => {
    const body = words.trim();
    if (!body || busy) return;
    if (practice) {
      close();
      toast(PRACTICE_MEMORY, 'warn');
      return;
    }
    setBusy(true);
    setProblem(null);
    const r = await addMemory(body, chat.conversationId);
    setBusy(false);
    if (!r.ok) return setProblem(r.message);
    close();
    toast(
      r.alreadyKept
        ? 'Nova already remembers that.'
        : 'Saved to memory. Nova uses it from your next question.',
      'gain',
    );
    window.dispatchEvent(new Event(REMEMBERED));
  };

  return (
    <Modal open={open} onClose={close} title={SAVE_LABEL}>
      <form
        data-slot="save-to-memory"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label htmlFor={id} className="text-sm text-ink-2">
          What should Nova remember? Put it in your own words.
        </label>
        <textarea
          id={id}
          ref={box}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          maxLength={MEMORY_MAX}
          rows={5}
          placeholder="For example: we plan to raise our seed round in March."
          className="mt-sm min-h-[120px] w-full rounded-card border border-rule-2 bg-paper p-sm text-sm text-ink focus-visible:border-accent"
        />
        <p className="mt-2xs text-xs text-muted">
          {practice ? PRACTICE_MEMORY : 'You can change or forget it any time on the Memory page.'}
        </p>
        {problem && (
          <p role="alert" className="mt-xs text-sm text-bad">
            {problem}
          </p>
        )}
        <div className="mt-md flex justify-end gap-xs">
          <button type="button" className="btn btn-sm btn-quiet" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-sm btn-primary" disabled={busy || !words.trim()}>
            {busy ? 'Saving…' : SAVE_LABEL}
          </button>
        </div>
      </form>
    </Modal>
  );
}
