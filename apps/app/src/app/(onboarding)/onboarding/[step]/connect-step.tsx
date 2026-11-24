'use client';
/**
 * Steps 5 and 6 · Connect QuickBooks / Stripe (S4.2.4, S4.2.5), with the read-only line under the
 * button (S4.6.2). The connections are practice ones until S6 (Stripe) and S7 (QuickBooks): a
 * "practice connection" chooser decides what happens, so every state (connected, failed, cancelled)
 * can be seen. The real ones replace the chooser with the provider's own approval page.
 */
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { ShieldCheck } from '@stratiq/ui/nova/kit';
import { StatusChip } from '@stratiq/ui/nova';

const MESSAGES: Record<string, Record<string, string>> = {
  QuickBooks: {
    failed:
      'QuickBooks didn’t give us access. You need to be an admin of the QuickBooks company. Try again, or ask your admin to connect it.',
    cancelled: 'You closed the QuickBooks window before finishing. Nothing was connected.',
  },
  Stripe: {
    failed: 'Stripe took too long to answer. Nothing was connected. Try again.',
    cancelled: 'You closed the Stripe window before finishing. Nothing was connected.',
  },
};

function Submit({ children, quiet = false }: { children: string; quiet?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={quiet ? 'btn btn-quiet' : 'btn btn-primary'} disabled={pending}>
      {pending && !quiet ? 'Connecting…' : children}
    </button>
  );
}

export function ConnectStep({
  provider,
  line,
  reads,
  status,
  result,
  connect,
  skip,
  next,
}: {
  provider: 'QuickBooks' | 'Stripe';
  line: string;
  reads: string[];
  status: string;
  result?: string;
  connect: (formData: FormData) => Promise<void>;
  skip?: { label: string; action: () => Promise<void> };
  /** Where Continue goes once this connection is in place. */
  next: string;
}) {
  const problem =
    (result && MESSAGES[provider]?.[result]) || (status !== 'pending' ? MESSAGES[provider]?.[status] : null);
  return (
    <div className="space-y-md">
      <p className="text-md text-ink-2">{line}</p>
      {status === 'connected' && (
        <div className="flex flex-wrap items-center gap-sm">
          <StatusChip tone="gain">Connected</StatusChip>
          <Link href={next} className="btn btn-primary">
            Continue
          </Link>
        </div>
      )}
      {problem && status !== 'connected' && (
        <p role="alert" className="rounded-chip border border-bad bg-bad-soft p-sm text-sm text-ink">
          {problem}
        </p>
      )}
      <div>
        <div className="mb-2xs text-sm font-medium text-ink">What we read</div>
        <ul className="list-disc space-y-2xs pl-lg text-sm text-ink-2">
          {reads.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
      <form action={connect} className="space-y-sm">
        <fieldset className="rounded-chip border border-dashed border-rule p-sm">
          <legend className="px-2xs text-xs text-muted">
            Practice connection: the real {provider} arrives later
          </legend>
          <label htmlFor={`outcome-${provider}`} className="text-xs text-muted">
            What happens when you connect
          </label>
          <select
            id={`outcome-${provider}`}
            name="outcome"
            className="field mt-2xs w-full"
            defaultValue="connected"
          >
            <option value="connected">It connects</option>
            <option value="failed">It fails</option>
            <option value="cancelled">I cancel it</option>
          </select>
        </fieldset>
        <div className="flex flex-wrap items-center gap-sm">
          <Submit>{status === 'connected' ? `Connect ${provider} again` : `Connect ${provider}`}</Submit>
        </div>
        <p className="flex items-center gap-xs text-sm text-ink">
          <ShieldCheck size={16} aria-hidden="true" className="text-ok" /> Read-only. Nova never changes your
          books.
        </p>
      </form>
      {!skip && status !== 'connected' && (
        <p className="text-xs text-muted">You can stop here and come back: you’ll land on this step.</p>
      )}
      {skip && (
        <form action={skip.action}>
          <Submit quiet>{skip.label}</Submit>
        </form>
      )}
    </div>
  );
}
