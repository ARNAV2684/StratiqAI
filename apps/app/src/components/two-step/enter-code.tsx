import { ActionForm } from '@/components/action-form';
import { SignOutButton } from '@/components/sign-out-button';
import { muted } from '@/components/styles';
import { enterCodeAction } from '@/lib/auth/two-step-actions';
import { CodeField } from './code-field';

/** The second step at sign-in (SEC3.A): the password was right, now the code from the phone. */
export function EnterCode({ next, admin }: { next: string | null; admin: boolean }) {
  return (
    <>
      <h1 className="text-xl font-semibold">Enter your code</h1>
      <p className={`mt-1 mb-5 text-sm ${muted}`}>
        Open the authenticator app on your phone and type the code it shows for StratiqAI.
      </p>
      <ActionForm action={enterCodeAction} submitLabel="Continue" pendingLabel="Checking…">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <input type="hidden" name="area" value={admin ? 'admin' : 'app'} />
        <CodeField autoFocus />
      </ActionForm>
      <p className={`mt-5 mb-3 text-xs ${muted}`}>
        Lost your phone? Contact the StratiqAI team and we&apos;ll help you back in.
      </p>
      <SignOutButton to={admin ? 'admin' : 'app'} />
    </>
  );
}
