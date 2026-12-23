'use client';

import Image from 'next/image';
import { useActionState } from 'react';
import { ActionForm } from '@/components/action-form';
import { alertError, alertInfo, buttonPrimary, muted } from '@/components/styles';
import { groupSecret } from '@/lib/auth/two-step';
import { confirmSetUpAction, startSetUpAction, type SetUpState } from '@/lib/auth/two-step-actions';
import { CodeField } from './code-field';

/** Two-step sign-in is off: what it is, and one button to start. `required`: they can't go on without it. */
export function SetUp({ required = false, next = null }: { required?: boolean; next?: string | null }) {
  const [state, start, pending] = useActionState<SetUpState>(startSetUpAction, {});
  if (state.factorId && state.qr && state.secret)
    return <ScanStep factorId={state.factorId} qr={state.qr} secret={state.secret} next={next} />;
  return (
    <>
      <h1 className="text-xl font-semibold">Set up two-step sign-in</h1>
      <p className={`mt-2 text-sm ${muted}`}>
        After your password, you&apos;ll type a 6-digit code from your phone. Then a stolen password
        isn&apos;t enough to open your numbers.
      </p>
      {required ? (
        <p className={`mt-sm ${alertInfo}`}>
          Your role can open a company&apos;s numbers, so you need this before you go on. It takes about a
          minute.
        </p>
      ) : null}
      <p className={`mt-sm mb-md text-sm ${muted}`}>
        You need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or
        1Password.
      </p>
      {state.error ? (
        <p role="alert" className={`mb-sm ${alertError}`}>
          {state.error}
        </p>
      ) : null}
      <form action={start}>
        <button type="submit" disabled={pending} className={buttonPrimary}>
          {pending ? 'Starting…' : 'Set up with my phone'}
        </button>
      </form>
    </>
  );
}

/** Scan the picture, then type the first code to prove the phone works. */
export function ScanStep({
  factorId,
  qr,
  secret,
  next = null,
}: {
  factorId: string;
  qr: string;
  secret: string;
  next?: string | null;
}) {
  return (
    <>
      <h1 className="text-xl font-semibold">Scan this with your phone</h1>
      <p className={`mt-2 text-sm ${muted}`}>
        In your authenticator app, add an account and scan the picture.
      </p>
      {/* Always black on white, in both looks: a scanner needs the contrast and the white edge. */}
      <div className="mx-auto my-md w-fit rounded-card bg-white p-md">
        <Image
          src={qr}
          alt="Picture to scan with your authenticator app"
          width={176}
          height={176}
          unoptimized
        />
      </div>
      <details className="mb-md text-sm">
        <summary className="link cursor-pointer">Can&apos;t scan it?</summary>
        <p className={`mt-2xs ${muted}`}>Type this key into the app instead:</p>
        <code className="mt-2xs block break-words text-ink select-all">{groupSecret(secret)}</code>
      </details>
      <ActionForm action={confirmSetUpAction} submitLabel="Turn it on" pendingLabel="Checking…">
        <input type="hidden" name="factorId" value={factorId} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <CodeField id="set-up-code" />
      </ActionForm>
    </>
  );
}
