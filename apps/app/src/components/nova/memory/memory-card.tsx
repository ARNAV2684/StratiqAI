'use client';
/**
 * S12.8.1, S12.4.2, S12.2.2 · One real memory, as Arnav directed it on 4 Dec 2026 (multiple choice):
 * - where it came from: "You told me" · "Nova found" · "You confirmed" (S2.6.17's labels), the day, and the
 *   sentence it came from;
 * - a decision shows the decision, the reason, Nova's prediction and what happened (S12.8.1; "what happened"
 *   is filled in from later runs in chunk E, S12.8.2);
 * - edit right in the card, the sentence still shown underneath ("Edit right in the card");
 * - forget asks once ("Ask once to confirm"): forgetting deletes it for good;
 * - a suggestion has Keep / Edit / No ("Want me to remember that?").
 *
 * Every act goes through `/api/memory/:id` as the signed-in person; the database checks the role again. The
 * card adds no number of its own: the founder's words, the dates and Nova's saved prediction, in `<Figures>`.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Figures, StatusChip, dayLong } from '@stratiq/ui/nova';
import { predictionInWords } from '@/app/(app)/lab/what-if-words';
import { TOO_EARLY_WORDS, outcomeInWords } from '@/lib/memory/track-record';
import { actOnMemory } from '@/lib/memory/client';
import { KIND_LABEL, ORIGIN_LABEL, type MemoryView } from '@/lib/memory/view';

export const FORGET_QUESTION =
  'Forget this for good? Nova will never use it again, and it can’t be brought back.';
export const NOT_KNOWN_YET = 'Not known yet.';

const FRESHNESS = {
  outdated: 'Its date has passed',
  may_be_out_of_date: 'May be out of date',
} as const;

export function MemoryNoteCard({
  v,
  canEdit,
  onChanged,
  heading: Heading = 'h3',
  suggestion = false,
}: {
  v: MemoryView;
  canEdit: boolean;
  /** The memory as it now is, or null when it's gone (forgotten, or a suggestion turned down). */
  onChanged: (now: MemoryView | null, what: 'kept' | 'edited' | 'forgotten' | 'turned_down') => void;
  /** E17: the card's heading level follows the page it sits on. */
  heading?: 'h2' | 'h3' | 'h4';
  /** A suggestion waiting for the person's OK: Keep / Edit / No. */
  suggestion?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(v.body);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const confirmYes = useRef<HTMLButtonElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const forgetButton = useRef<HTMLButtonElement>(null);
  const editId = useId();

  useEffect(() => {
    if (editing) box.current?.focus();
  }, [editing]);
  useEffect(() => {
    if (asking) confirmYes.current?.focus();
  }, [asking]);

  const isDecision = v.kind === 'decision' && v.decision !== null;
  const prediction = isDecision ? predictionInWords(v.decision!.prediction) : null;
  // S12.8.2 (chunk E): the newest month closed since the save, or "too early"; unknown otherwise.
  const happened =
    isDecision && v.decision!.outcome
      ? outcomeInWords(v.decision!.outcome)
      : isDecision && v.decision!.tooEarly
        ? TOO_EARLY_WORDS
        : null;
  const title = isDecision && v.topic ? v.topic : v.body;
  const showQuote = v.quote && v.quote.trim() !== v.body.trim();

  async function act(action: 'keep' | 'edit' | 'forget' | 'turn_down', body?: string) {
    setBusy(true);
    setProblem(null);
    const r = await actOnMemory(v.id, action, body);
    setBusy(false);
    if (!r.ok) return setProblem(r.message);
    setEditing(false);
    setAsking(false);
    onChanged(
      r.memory,
      action === 'keep'
        ? 'kept'
        : action === 'edit'
          ? 'edited'
          : action === 'forget'
            ? 'forgotten'
            : 'turned_down',
    );
  }

  return (
    <article
      className="flex flex-col gap-sm p-lg"
      data-memory={v.id}
      aria-label={`${KIND_LABEL[v.kind]}: ${title}`}
    >
      <div className="flex flex-wrap items-center gap-xs">
        <StatusChip tone="mute">{KIND_LABEL[v.kind]}</StatusChip>
        <StatusChip tone="person">{ORIGIN_LABEL[v.origin]}</StatusChip>
        {v.freshness !== 'current' && !v.endedOn && (
          <StatusChip tone="warn">{FRESHNESS[v.freshness]}</StatusChip>
        )}
        {v.endedOn && <StatusChip tone="mute">No longer true</StatusChip>}
        {v.replaced && <StatusChip tone="mute">Replaced by a newer one</StatusChip>}
        <span className="num ml-auto text-xs text-muted">
          {suggestion ? 'Suggested ' : ''}
          {dayLong(v.on)}
        </span>
      </div>

      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) void act('edit', draft.trim());
          }}
        >
          <label htmlFor={editId} className="label text-xs">
            {suggestion ? 'Change it, then keep it' : 'Edit what Nova remembers'}
          </label>
          <textarea
            id={editId}
            ref={box}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            rows={3}
            className="field mt-2xs w-full text-md"
          />
          <div className="mt-xs flex flex-wrap gap-xs">
            <button type="submit" className="btn btn-sm btn-primary" disabled={busy || !draft.trim()}>
              {suggestion ? 'Keep it' : 'Save'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setDraft(v.body);
                editButton.current?.focus();
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <Heading className="text-lg leading-snug">
          <Figures text={title} />
        </Heading>
      )}

      {isDecision && (
        <dl className="grid gap-xs text-sm sm:grid-cols-[120px_1fr]">
          {v.topic && !editing && (
            <>
              <dt className="text-muted">Why</dt>
              <dd className="text-ink-2">
                <Figures text={v.body} />
              </dd>
            </>
          )}
          <dt className="text-muted">Nova predicted</dt>
          <dd className={prediction ? 'text-ink-2' : 'italic text-muted'}>
            <Figures text={prediction ?? 'No prediction was saved with this decision.'} />
          </dd>
          <dt className="text-muted">What happened</dt>
          {happened ? (
            <dd className="text-ink-2">
              <Figures text={happened} />
            </dd>
          ) : (
            <dd className="italic text-muted">{NOT_KNOWN_YET}</dd>
          )}
        </dl>
      )}

      {showQuote && (
        <p className="text-sm text-muted">
          From your words:{' '}
          <span className="text-ink-2">
            “<Figures text={v.quote!} />”
          </span>
        </p>
      )}
      {v.sourceKind === 'decision' && (
        <p className="text-sm text-muted">From a what-if you saved in the Decision Lab.</p>
      )}
      {v.sourceKind === 'memory_page' && <p className="text-sm text-muted">You added this yourself.</p>}
      {(v.editedOn || v.endedOn) && (
        <p className="num text-xs text-muted">
          {v.editedOn ? `Edited ${dayLong(v.editedOn)}.` : ''}
          {v.editedOn && v.endedOn ? ' ' : ''}
          {v.endedOn ? `No longer true from ${dayLong(v.endedOn)}.` : ''}
        </p>
      )}

      {problem && (
        <p role="alert" className="text-sm text-bad">
          {problem}
        </p>
      )}

      {asking ? (
        <div role="group" aria-label="Forget this memory" className="rounded-card border border-rule-2 p-md">
          <p className="text-sm text-ink">{FORGET_QUESTION}</p>
          <div className="mt-xs flex flex-wrap gap-xs">
            <button
              ref={confirmYes}
              type="button"
              className="btn btn-sm btn-primary"
              disabled={busy}
              onClick={() => void act('forget')}
            >
              Forget it
            </button>
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              disabled={busy}
              onClick={() => {
                setAsking(false);
                forgetButton.current?.focus();
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        canEdit &&
        !editing && (
          <div className="flex flex-wrap gap-xs pt-xs">
            {suggestion && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busy}
                onClick={() => void act('keep')}
              >
                Keep
              </button>
            )}
            <button
              ref={editButton}
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
            {suggestion ? (
              <button
                type="button"
                className="btn btn-sm btn-quiet"
                disabled={busy}
                onClick={() => void act('turn_down')}
              >
                No
              </button>
            ) : (
              <button
                ref={forgetButton}
                type="button"
                className="btn btn-sm btn-quiet"
                disabled={busy}
                onClick={() => setAsking(true)}
              >
                Forget
              </button>
            )}
          </div>
        )
      )}
    </article>
  );
}
