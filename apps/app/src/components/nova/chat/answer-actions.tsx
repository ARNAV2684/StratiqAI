'use client';
/**
 * S11.4.5 (chunk J) · The quiet row at the foot of each answer: thumbs up, thumbs down, "Copy answer".
 *
 * Arnav, 2 Dec 2026: "You go with all recommended options and build". The choices taken (S11's page, chunk J):
 * - either thumb opens an optional note ("Anything to add? Optional") with Send; a second press changes the
 *   thumb, the last one counts;
 * - "Copy answer" copies the answer's checked text, its "Checked against …" line and the day its numbers reach;
 * - on the practice tour the row shows and nothing is saved ("Practice tour: feedback isn't saved.").
 *
 * Polish, 5 Dec 2026 (Arnav: "First 2 sentences + play (Recommended)"): "Listen" reads the whole answer in
 * Nova's voice, and "Stop" ends it. It plays even with the voice switched off: pressing it is the ask.
 */
import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Copy, Square, ThumbsDown, ThumbsUp, Volume2, clsx } from '@stratiq/ui/nova/kit';
import { dayLong, hush, speakAll, spokenParts, useNova } from '@stratiq/ui/nova';
import type { NovaAnswer } from '@/lib/nova/chat-types';
import { NOTE_MAX, type Rating } from '@/lib/nova/feedback';
import { SAVE_LABEL, answerMemoryText, openSaveToMemory } from '../memory/save-to-memory';
import type { ChatMode } from './chat-provider';

export const PRACTICE_FEEDBACK = 'Practice tour: feedback isn’t saved.';
export const NOTE_LABEL = 'Anything to add? Optional';

/** The saved answer feedback goes to, or null when nothing is saved (the practice tour, an unsaved answer). */
export function feedbackTarget(mode: ChatMode, messageId: string | null): string | null {
  return mode === 'member' && messageId ? messageId : null;
}

/** What "Copy answer" puts on the clipboard: Nova's checked words, where they come from and how recent. */
export function answerCopyText(a: NovaAnswer): string {
  const parts = [a.text.trim()];
  const tail = [a.evidence?.text, a.dataAsOf ? `Numbers as of ${dayLong(a.dataAsOf)}.` : null].filter(
    Boolean,
  );
  if (tail.length) parts.push(tail.join(' '));
  return parts.join('\n\n');
}

export const COPY_REFUSED = 'Your browser blocked the clipboard. Select the answer and copy it instead.';

/** "Copy answer": says "Answer copied." only once the words are on the clipboard (as the board report does). */
export async function copyAnswer(
  a: NovaAnswer,
  write: ((text: string) => Promise<void>) | undefined,
  toast: (message: string, tone: 'arc' | 'warn') => void,
): Promise<void> {
  try {
    if (!write) throw new Error('no clipboard');
    await write(answerCopyText(a));
    toast('Answer copied.', 'arc');
  } catch {
    toast(COPY_REFUSED, 'warn');
  }
}

async function sendFeedback(body: { messageId: string; rating: Rating; note?: string }): Promise<boolean> {
  try {
    const r = await fetch('/api/nova/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return r.ok;
  } catch {
    return false;
  }
}

type Saving = 'idle' | 'saving' | 'saved' | 'failed';

/** "Listen" / "Stop": the whole answer in Nova's voice, said in words, one line after another. */
function ListenButton({ text }: { text: string }) {
  const [playing, setPlaying] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true; // React's dev mode mounts twice: set it again after the first clean-up
    return () => {
      live.current = false;
    };
  }, []);
  const listen = async () => {
    setPlaying(true);
    await speakAll(spokenParts(text));
    if (live.current) setPlaying(false);
  };
  return (
    <button
      type="button"
      className="btn btn-sm btn-quiet inline-flex items-center gap-3xs"
      aria-pressed={playing}
      onClick={() => (playing ? hush() : void listen())}
    >
      {playing ? <Square size={13} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
      {playing ? 'Stop' : 'Listen'}
    </button>
  );
}

export function AnswerActions({
  a,
  mode,
  messageId,
  initial = null,
}: {
  a: NovaAnswer;
  mode: ChatMode;
  messageId: string | null;
  /** The person's earlier thumb on this answer, when the chat was reopened. */
  initial?: Rating | null;
}) {
  const { toast } = useNova();
  const target = feedbackTarget(mode, messageId);
  // An answer that couldn't be saved can still be copied; there is nothing to rate it against.
  const canRate = mode === 'practice' || target !== null;
  const [rating, setRating] = useState<Rating | null>(initial);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState<Saving>('idle');

  const rate = async (r: Rating) => {
    setRating(r);
    setNoteOpen(true);
    if (!target) return;
    setSaving('saving');
    setSaving((await sendFeedback({ messageId: target, rating: r })) ? 'saved' : 'failed');
  };

  const sendNote = async () => {
    if (!rating) return;
    setNoteOpen(false);
    if (!target) return;
    setSaving('saving');
    const ok = await sendFeedback({ messageId: target, rating, note: note.trim() });
    setSaving(ok ? 'saved' : 'failed');
    if (ok) setNote('');
  };

  const thumb = (r: Rating, label: string, Icon: typeof ThumbsUp) => (
    <button
      type="button"
      className={clsx('icon-btn', rating === r && 'text-accent')}
      aria-label={label}
      aria-pressed={rating === r}
      onClick={() => void rate(r)}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );

  return (
    <div className="mt-md border-t border-rule pt-xs" data-slot="answer-actions">
      <div className="flex flex-wrap items-center gap-2xs text-sm text-muted">
        {canRate && (
          <>
            {thumb('up', 'This helped', ThumbsUp)}
            {thumb('down', 'This didn’t help', ThumbsDown)}
          </>
        )}
        <button
          type="button"
          className="btn btn-sm btn-quiet inline-flex items-center gap-3xs"
          onClick={() => {
            const clip = navigator.clipboard;
            void copyAnswer(a, clip ? (t) => clip.writeText(t) : undefined, toast);
          }}
        >
          <Copy size={14} aria-hidden="true" /> Copy answer
        </button>
        <ListenButton text={a.text} />
        {/* Arnav, 8 Dec 2026: save what Nova said, in the founder's own words if they like. */}
        <button
          type="button"
          className="btn btn-sm btn-quiet inline-flex items-center gap-3xs"
          onClick={() => openSaveToMemory(answerMemoryText(a))}
        >
          <BookmarkPlus size={14} aria-hidden="true" /> {SAVE_LABEL}
        </button>
        <span role="status" className="text-xs">
          {mode === 'practice' && rating
            ? PRACTICE_FEEDBACK
            : saving === 'saved'
              ? 'Thanks, saved.'
              : saving === 'failed'
                ? 'That didn’t save. Please try again.'
                : ''}
        </span>
      </div>
      {noteOpen && (
        <form
          className="mt-xs space-y-2xs"
          onSubmit={(e) => {
            e.preventDefault();
            void sendNote();
          }}
        >
          <label className="block text-xs text-muted">
            {NOTE_LABEL}
            <textarea
              className="field mt-3xs block min-h-[72px] w-full rounded-[12px] py-2xs text-sm"
              rows={2}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex gap-2xs">
            <button type="submit" className="btn btn-sm" disabled={note.trim() === '' || saving === 'saving'}>
              Send
            </button>
            <button type="button" className="btn btn-sm btn-quiet" onClick={() => setNoteOpen(false)}>
              No thanks
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
