'use client';
/**
 * Step 7 · Reading your books (S4.2.6), with the counters (S4.6.1). It asks the server every second
 * where the first load is; it's safe to close the page, and coming back lands here (S4.1.2).
 * Practice connections until S6 and S7: see lib/onboarding/practice-reading.ts.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ReadingBooks, StatusChip } from '@stratiq/ui/nova';
import { Check, Loader2 } from '@stratiq/ui/nova/kit';
import type { ReadingState, SourceLine } from '@/lib/onboarding/practice-reading';
import { readingStatusAction } from '../actions';

function Lines({ title, lines }: { title: string; lines: SourceLine[] }) {
  return (
    <div>
      <div className="mb-2xs text-sm font-medium text-ink">{title}</div>
      <ul className="space-y-2xs text-sm">
        {lines.map((l) => (
          <li key={l.label} className="flex items-center gap-xs" data-line={l.label} data-state={l.state}>
            {l.state === 'done' ? (
              <Check size={14} aria-hidden="true" className="text-ok" />
            ) : l.state === 'loading' ? (
              <Loader2
                size={14}
                aria-hidden="true"
                className="animate-spin text-accent motion-reduce:animate-none"
              />
            ) : (
              <span
                aria-hidden="true"
                className="inline-block h-[14px] w-[14px] rounded-pill border border-rule"
              />
            )}
            <span className={l.state === 'waiting' ? 'text-muted' : 'text-ink'}>{l.label}</span>
            <span className="sr-only">{l.state}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReadingLive({ initial, stripe }: { initial: ReadingState | null; stripe: boolean }) {
  const [state, setState] = useState<ReadingState | null>(initial);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      try {
        const next = await readingStatusAction();
        if (stopped) return;
        setState(next);
        setLost(false);
        if (next?.done) return;
      } catch {
        if (!stopped) setLost(true);
      }
      timer = setTimeout(ask, 1000);
    };
    void ask();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <div className="space-y-md">
      <p className="text-md text-ink-2">
        This usually takes a few minutes. Nova checks every row as it reads.
      </p>
      <StatusChip tone="arc">Practice connections: the counts are the practice company’s</StatusChip>
      <div className="grid gap-md sm:grid-cols-2">
        <Lines title="QuickBooks" lines={state?.quickbooks ?? []} />
        {stripe && <Lines title="Stripe" lines={state?.stripe ?? []} />}
      </div>
      {state && (
        <ReadingBooks
          reading={state.reading}
          done={state.done}
          pendingNote="Still reading. It’s safe to close this page: you’ll come back to this step."
        />
      )}
      {lost && (
        <p role="status" className="text-sm text-muted">
          Lost touch for a moment. Still trying.
        </p>
      )}
      {state?.done ? (
        <Link href="/onboarding/first-look" className="btn btn-primary">
          See your first look
        </Link>
      ) : (
        <p className="text-sm text-muted">You can close this page and come back any time.</p>
      )}
    </div>
  );
}
