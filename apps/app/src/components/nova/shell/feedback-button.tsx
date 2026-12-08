'use client';
/**
 * Review fix 16 (Arnav, 6 Dec 2026: 'Add a "Send feedback" button'). In the top bar: a short note to the
 * team, sent with the page it came from (`POST /api/feedback`, emailed to the team inbox).
 */
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { MessageSquarePlus } from '@stratiq/ui/nova/kit';
import { Modal, useNova } from '@stratiq/ui/nova';

const MAX = 2000;

export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const page = usePathname();
  const { toast } = useNova();

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: text, page }),
      });
      const answer = (await response.json()) as { ok: boolean; error?: string };
      if (!answer.ok) throw new Error(answer.error ?? 'It didn’t send. Try again in a minute.');
      setOpen(false);
      setText('');
      toast('Thanks! Your feedback reached the team.', 'gain');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'It didn’t send. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-sm hidden sm:inline-flex"
        onClick={() => setOpen(true)}
        data-slot="send-feedback"
        aria-label="Send feedback"
        title="Send feedback"
      >
        {/* The icon alone below wide screens, so the search box keeps its room (8 Dec 2026). */}
        <MessageSquarePlus size={16} aria-hidden="true" />
        <span className="hidden xl:inline">Send feedback</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Send feedback">
        <label htmlFor="feedback-text" className="text-sm text-ink-2">
          What works, what doesn’t, what you’d like next. It goes straight to the StratiqAI team, with the
          page you’re on.
        </label>
        <textarea
          id="feedback-text"
          className="mt-sm min-h-[140px] w-full rounded-card border border-rule-2 bg-paper p-sm text-sm text-ink"
          maxLength={MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="mt-2xs text-right text-xs text-muted">
          <span className="num">{text.length}</span> / <span className="num">{MAX}</span>
        </div>
        {error && (
          <p role="alert" className="mt-xs text-sm text-bad">
            {error}
          </p>
        )}
        <div className="mt-md flex justify-end gap-xs">
          <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => void send()}
            disabled={busy || text.trim().length === 0}
            aria-busy={busy}
          >
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      </Modal>
    </>
  );
}
