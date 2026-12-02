'use client';
/**
 * S10.3.3 · Save with a reason. The reason is required, 3 to 500 characters (Arnav, 2 Dec 2026: "3 to 500
 * characters"); a save that changes nothing is refused ("Refuse it, say nothing changed"). Owner and admins
 * save; everyone else sees the box greyed with a note (Arnav: "The box, greyed, with a note"). The practice
 * tour saves nothing. The server checks every one of these again.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Figures, useNova } from '@stratiq/ui/nova';
import { BookmarkPlus } from '@stratiq/ui/nova/kit';
import type { Prediction } from '@stratiq/db/decisions';
import { predictionInWords } from './what-if-words';
import type { WhatIfInput } from './use-trial';

export const CANT_SAVE = 'Only the owner and admins can save a what-if.';
export const PRACTICE_OFF = 'Practice tour: saving is off.';
const REASON = { min: 3, max: 500 } as const;

type Saved = {
  ok: true;
  version: number;
  savedAfterVersion: number | null;
  changed: string | null;
  prediction: Prediction | null;
};

export function SaveBox({
  input,
  practice,
  canSave,
  onSaved,
}: {
  input: WhatIfInput;
  practice: boolean;
  /** Null while it's being read. */
  canSave: boolean | null;
  onSaved: () => void;
}) {
  const router = useRouter();
  const { toast } = useNova();
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const off = practice || canSave !== true;
  const note = practice ? PRACTICE_OFF : canSave === false ? CANT_SAVE : null;

  async function save() {
    if (why.trim().length < REASON.min) {
      setProblems([`A reason of ${REASON.min} to ${REASON.max} characters is needed.`]);
      return;
    }
    setBusy(true);
    setProblems([]);
    setDone(null);
    try {
      const response = await fetch('/api/what-if/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ whatIf: input, reason: why }),
      });
      const answer = (await response.json()) as Saved | { ok: false; problems?: string[] };
      if (!answer.ok) {
        setProblems(answer.problems?.length ? answer.problems : ['That couldn’t be saved. Try again.']);
        return;
      }
      const after =
        answer.savedAfterVersion === null
          ? ''
          : ` Someone saved version ${answer.savedAfterVersion} just before, so this one comes after it.`;
      const said = predictionInWords(answer.prediction);
      setDone(`Saved as version ${answer.version}.${after}${said ? ` ${said}` : ''}`);
      setWhy('');
      toast(`Saved as version ${answer.version}, with your reason.`, 'arc');
      onSaved();
      // The save made a new run: every page reads it, with the same cards (Custom is chart-only).
      router.refresh();
    } catch {
      setProblems(['That couldn’t be saved just now. Try again.']);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-nova="lab-save" className={off ? 'opacity-60' : undefined}>
      <label className="mt-lg block">
        <span className="label mb-xs block">Why are you considering this?</span>
        <textarea
          className="field min-h-[72px] w-full"
          value={why}
          maxLength={REASON.max}
          disabled={off || busy}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="For example: to ship the analytics product before renewals."
        />
      </label>
      <div className="mt-sm flex flex-wrap items-center gap-xs">
        <button
          type="button"
          className="btn btn-primary"
          disabled={off || busy}
          aria-disabled={off || busy}
          onClick={() => void save()}
        >
          <BookmarkPlus size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save this what-if'}
        </button>
        {note ? (
          <span className="text-xs text-muted">{note}</span>
        ) : (
          <span className="text-xs text-muted">
            A new version. Your forecast, cards and Base, Best and Worst don’t change.
          </span>
        )}
      </div>
      {problems.length > 0 && (
        <ul role="alert" className="mt-sm space-y-2xs text-sm text-bad">
          {problems.map((p) => (
            <li key={p}>
              <Figures text={p} />
            </li>
          ))}
        </ul>
      )}
      {done && (
        <p role="status" className="mt-sm text-sm text-ink">
          <Figures text={done} />
        </p>
      )}
    </div>
  );
}
