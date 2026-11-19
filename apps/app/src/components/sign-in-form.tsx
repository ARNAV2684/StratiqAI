import { ActionForm } from '@/components/action-form';
import { input, label } from '@/components/styles';
import { signInAction } from '@/lib/auth/actions';

/** Email and password. `area="admin"` sends staff to the admin console after signing in. */
export function SignInForm({ next, area }: { next: string | null; area: 'app' | 'admin' }) {
  return (
    <ActionForm action={signInAction} submitLabel="Sign in" pendingLabel="Signing in…">
      <input type="hidden" name="area" value={area} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <div>
        <label htmlFor="email" className={label}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className={`mt-1 ${input}`}
        />
      </div>
      <div>
        <label htmlFor="password" className={label}>
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={`mt-1 ${input}`}
        />
      </div>
    </ActionForm>
  );
}
