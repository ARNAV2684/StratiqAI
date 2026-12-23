import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { buttonPrimary, buttonQuiet, buttonSecondary, muted } from '@/components/styles';
import { turnOffAction } from '@/lib/auth/two-step-actions';
import { CodeField } from './code-field';

/** Two-step sign-in is on. `required`: they may only move it to a new phone. Turning it off (or moving to a new phone) needs a code. */
export function IsOn({ home, required = false }: { home: string; required?: boolean }) {
  return (
    <>
      <h1 className="text-xl font-semibold">Two-step sign-in is on</h1>
      <p className={`mt-2 mb-md text-sm ${muted}`}>
        We&apos;ll ask for a code from your phone each time you sign in.
      </p>
      <Link href={home} className={buttonPrimary}>
        Open StratiqAI
      </Link>
      <details className="mt-md" data-slot="turn-off">
        <summary className={`cursor-pointer ${buttonQuiet}`}>
          {required ? 'Moving to a new phone' : 'New phone, or turn it off'}
        </summary>
        <p className={`mt-sm mb-sm text-sm ${muted}`}>
          Type a code from the phone you use now.{' '}
          {required
            ? 'We’ll take that phone off and ask you to set up the new one.'
            : 'For a new phone, turn it off here, then set it up again.'}
        </p>
        <ActionForm
          action={turnOffAction}
          submitLabel={required ? 'Take this phone off' : 'Turn it off'}
          pendingLabel="Checking…"
          buttonClassName={buttonSecondary}
        >
          <CodeField id="off-code" />
        </ActionForm>
      </details>
    </>
  );
}
