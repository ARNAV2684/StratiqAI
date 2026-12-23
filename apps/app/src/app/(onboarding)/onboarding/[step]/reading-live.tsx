'use client';
/**
 * Reading your books (S4.2.6, S4.6.1): what the jobs have really read so far, asked for every few
 * seconds. It's safe to close the page: the reading carries on, and coming back lands here.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Loader2 } from '@stratiq/ui/nova/kit';
import { count } from '@stratiq/ui/nova';
import type { LineState, ReadingView } from '@/lib/onboarding/reading';

const POLL_MS = 3000;
const SAID: Record<LineState, string> = { done: 'done', loading: 'reading now', waiting: 'not yet' };

function Mark({ state }: { state: LineState }) {
  if (state === 'done') return <Check size={16} aria-hidden="true" className="shrink-0 text-ok" />;
  if (state === 'loading')
    return (
      <Loader2
        size={16}
        aria-hidden="true"
        className="shrink-0 animate-spin text-accent motion-reduce:animate-none"
      />
    );
  return (
    <span
      aria-hidden="true"
      className="inline-block h-[16px] w-[16px] shrink-0 rounded-pill border border-rule"
    />
  );
}

function Line({ label, state, read }: { label: string; state: LineState; read?: number | null }) {
  return (
    <li className="flex items-center gap-xs text-sm" data-state={state}>
      <Mark state={state} />
      <span className={state === 'waiting' ? 'text-muted' : 'text-ink'}>{label}</span>
      <span className="sr-only">{SAID[state]}</span>
      {typeof read === 'number' && <span className="num ml-auto text-muted">{count(read)}</span>}
    </li>
  );
}

const STATUS: Record<ReadingView['state'], string> = {
  reading: 'Nova is reading your books. This can take a few minutes.',
  'working-out': 'Everything is read. Nova is working out your numbers, which takes about three minutes.',
  done: 'Done. Your numbers are ready.',
  failed: 'Nova has stopped for now.',
  reconnect: 'Nova has stopped for now.',
};

export function ReadingLive({
  initial,
  check,
  retry,
  skipStripe,
  next = '/onboarding/first-look',
}: {
  initial: ReadingView;
  /** Left out in the design preview, which stands still. */
  check?: () => Promise<ReadingView>;
  retry?: () => Promise<ReadingView>;
  skipStripe: () => Promise<void>;
  next?: string;
}) {
  const [view, setView] = useState(initial);
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const moving = view.state === 'reading' || view.state === 'working-out';

  useEffect(() => {
    if (!moving || !check) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      try {
        const latest = await check();
        // Undefined when the server sent the person to another step.
        if (stopped || !latest) return;
        setView(latest);
        setLost(false);
      } catch {
        if (stopped) return;
        setLost(true);
      }
      timer = setTimeout(ask, POLL_MS);
    };
    timer = setTimeout(ask, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [moving, check]);

  async function tryAgain() {
    if (!retry) return;
    setBusy(true);
    try {
      const latest = await retry();
      if (latest) setView(latest);
      setLost(false);
    } catch {
      setLost(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-md">
      <p className="text-md text-ink-2" role="status">
        {STATUS[view.state]}
      </p>
      <div className="grid gap-lg sm:grid-cols-2">
        {view.sources.map((s) => (
          <section key={s.source} aria-label={s.name}>
            <h2 className="mb-xs text-sm font-medium text-ink">{s.name}</h2>
            <ul className="space-y-xs">
              {s.lines.map((l) => (
                <Line key={l.label} label={l.label} state={l.state} read={l.count} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <ul className="border-t border-rule pt-md">
        <Line
          label="Your cash, burn, MRR and runway"
          state={view.state === 'done' ? 'done' : view.state === 'working-out' ? 'loading' : 'waiting'}
        />
      </ul>
      {view.problem && (
        <p role="alert" className="note bad">
          {view.problem}
        </p>
      )}
      {lost && <p className="text-sm text-muted">Lost touch for a moment. Still trying.</p>}
      <div className="flex flex-wrap items-center gap-sm">
        {view.state === 'done' && (
          <Link href={next} className="btn btn-primary">
            See your first look
          </Link>
        )}
        {view.state === 'failed' && (
          <button type="button" className="btn btn-primary" onClick={() => void tryAgain()} disabled={busy}>
            {busy ? 'Trying…' : 'Try again'}
          </button>
        )}
        {view.state === 'reconnect' && (
          <Link href={`/onboarding/${view.about}`} className="btn btn-primary">
            Connect again
          </Link>
        )}
        {(view.state === 'failed' || view.state === 'reconnect') && view.about === 'stripe' && (
          <form action={skipStripe}>
            <button type="submit" className="btn btn-quiet">
              Carry on without Stripe
            </button>
          </form>
        )}
      </div>
      {moving && (
        <p className="text-sm text-muted">
          It’s safe to close this page. The reading carries on, and you’ll come back to this step.
        </p>
      )}
    </div>
  );
}
