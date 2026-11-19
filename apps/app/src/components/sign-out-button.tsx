import { buttonQuiet } from '@/components/styles';

/** A plain form that posts to `/auth/sign-out`. Works without JavaScript. */
export function SignOutButton({
  to = 'app',
  className = buttonQuiet,
}: {
  to?: 'app' | 'admin';
  className?: string;
}) {
  return (
    <form action="/auth/sign-out" method="post">
      <input type="hidden" name="to" value={to} />
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
