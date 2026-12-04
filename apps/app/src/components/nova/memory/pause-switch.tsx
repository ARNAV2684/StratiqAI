'use client';
/**
 * S12.4.2 · "Pause memory" on the Memory page, for the whole company (Arnav, 4 Dec 2026: "Both", "The whole
 * company"). While paused Nova keeps nothing new and uses nothing it remembers; nothing is deleted, and the
 * memories stay on the page to read, edit or forget. Shows who last switched it and the day. Viewers see the
 * state but no button (the database refuses them too).
 */
import { useState } from 'react';
import { StatusChip, dayLong } from '@stratiq/ui/nova';
import { setMemoryPause } from '@/lib/memory/client';
import type { PauseView } from '@/lib/memory/view';

export const PAUSE = 'Pause memory';
export const RESUME = 'Turn memory back on';
export const ON_WORDS = 'Nova keeps what you tell it and uses it in its answers.';
export const PAUSED_WORDS =
  'Nova keeps nothing new and uses nothing it remembers, for everyone in your company. Nothing is deleted.';

export function pausedLine(p: PauseView | null): string | null {
  if (!p) return null;
  return `${p.paused ? 'Paused' : 'Turned back on'} by ${p.by} on ${dayLong(p.on)}.`;
}

export function PauseSwitch({
  paused,
  pause,
  canEdit,
  onChanged,
}: {
  paused: boolean;
  pause: PauseView | null;
  canEdit: boolean;
  onChanged: (now: PauseView) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const line = pausedLine(pause);

  const flip = async () => {
    setBusy(true);
    setError(null);
    const answer = await setMemoryPause(!paused);
    setBusy(false);
    if (answer.ok) onChanged(answer.pause);
    else setError(answer.message);
  };

  return (
    <section data-nova="memory-pause" className="panel p-lg" aria-labelledby="memory-pause-heading">
      <div className="flex flex-wrap items-start justify-between gap-md">
        <div className="min-w-0">
          <h2 id="memory-pause-heading" className="flex items-center gap-xs text-base font-semibold">
            Memory
            <StatusChip tone={paused ? 'warn' : 'gain'}>{paused ? 'Paused' : 'On'}</StatusChip>
          </h2>
          <p className="mt-2xs text-sm text-muted">{paused ? PAUSED_WORDS : ON_WORDS}</p>
          {line && <p className="mt-2xs text-xs text-muted">{line}</p>}
        </div>
        {canEdit && (
          <button
            type="button"
            className={paused ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
            onClick={() => void flip()}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? 'Saving…' : paused ? RESUME : PAUSE}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-sm text-sm text-bad">
          {error}
        </p>
      )}
    </section>
  );
}
