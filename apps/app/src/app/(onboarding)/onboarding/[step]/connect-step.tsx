'use client';
/**
 * Connect QuickBooks, connect Stripe (S4.2.4, S4.2.5): one click to the provider's own approval page,
 * which brings the person back here. What we read and the read-only line sit under the button (S4.6.2).
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { ShieldCheck } from '@stratiq/ui/nova/kit';
import { StatusChip } from '@stratiq/ui/nova';

function Skip({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-quiet" disabled={pending}>
      {children}
    </button>
  );
}

export function ConnectStep({
  provider,
  why,
  reads,
  connected,
  problem,
  button,
  skip,
  next,
}: {
  provider: 'QuickBooks' | 'Stripe';
  why: string;
  reads: readonly string[];
  connected: boolean;
  /** Why the last try didn't connect, in plain words. */
  problem: string | null;
  /** The provider's connect button. */
  button: ReactNode;
  skip?: { label: string; action: () => Promise<void> };
  /** Where Continue goes once it is connected. */
  next: string;
}) {
  return (
    <div className="space-y-md">
      <p className="text-md text-ink-2">{why}</p>
      {connected ? (
        <div className="flex flex-wrap items-center gap-sm">
          <StatusChip tone="gain">Connected</StatusChip>
          <span className="text-sm text-ink-2">Nova has started reading it.</span>
        </div>
      ) : (
        problem && (
          <p role="alert" className="note bad">
            {problem}
          </p>
        )
      )}
      <div>
        <h2 className="mb-2xs text-sm font-medium text-ink">What Nova reads</h2>
        <ul className="list-disc space-y-2xs pl-lg text-sm text-ink-2">
          {reads.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-sm">
        {connected ? (
          <Link href={next} className="btn btn-primary">
            Continue
          </Link>
        ) : (
          button
        )}
        {skip && !connected && (
          <form action={skip.action}>
            <Skip>{skip.label}</Skip>
          </form>
        )}
      </div>
      <p className="flex items-center gap-xs text-sm text-ink">
        <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-ok" /> Read-only. Nova never
        changes anything in {provider}.
      </p>
      {!connected && (
        <p className="text-xs text-muted">You can stop here and come back: you’ll land on this step.</p>
      )}
    </div>
  );
}
