'use client';

import { useActionState, type ReactNode } from 'react';
import type { FormState } from '@/lib/form-state';
import { alertError, alertNotice, buttonPrimary } from './styles';

/**
 * A form wired to a server action. It shows the action's error or notice, and a busy button while
 * the action runs. The fields are passed in as children, so they render on the server.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = 'Working…',
  className = 'space-y-4',
  buttonClassName = buttonPrimary,
  hideFormAfterNotice = false,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
  buttonClassName?: string;
  /** When the notice is the end of the road ("check your email"), drop the fields. */
  hideFormAfterNotice?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.notice && hideFormAfterNotice) {
    return (
      <p role="status" className={alertNotice}>
        {state.notice}
      </p>
    );
  }
  return (
    <form action={formAction} className={className}>
      {state.error ? (
        <p role="alert" className={alertError}>
          {state.error}
        </p>
      ) : null}
      {state.notice ? (
        <p role="status" className={alertNotice}>
          {state.notice}
        </p>
      ) : null}
      {children}
      <button type="submit" disabled={pending} className={buttonClassName}>
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
