import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonPrimary, link, muted } from '@/components/styles';
import { confirmLinkAction } from '@/lib/auth/actions';

export const metadata: Metadata = { title: 'Continue · StratiqAI', robots: { index: false } };

const COPY: Record<string, { title: string; body: string; button: string }> = {
  invite: {
    title: 'Welcome to StratiqAI',
    body: 'Your invite is ready. Continue to choose your own password.',
    button: 'Continue',
  },
  recovery: {
    title: 'Reset your password',
    body: 'Continue to choose a new password.',
    button: 'Continue',
  },
};

/**
 * The page an invite or reset email links to. Opening it uses nothing up: the one-time token is
 * exchanged only when the person presses the button. Email scanners that open links are harmless.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const { token_hash: tokenHash, type } = await searchParams;
  const copy = type ? COPY[type] : undefined;
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="w-full max-w-sm rounded-[var(--sq-radius)] border border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] p-6">
        {copy && tokenHash ? (
          <>
            <h1 className="text-xl font-semibold">{copy.title}</h1>
            <p className={`mt-1 mb-5 text-sm ${muted}`}>{copy.body}</p>
            <form action={confirmLinkAction}>
              <input type="hidden" name="token_hash" value={tokenHash} />
              <input type="hidden" name="type" value={type} />
              <button type="submit" className={buttonPrimary}>
                {copy.button}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">This link isn&apos;t complete</h1>
            <p className={`mt-1 mb-5 text-sm ${muted}`}>
              Open the link from your email again, or copy the whole address into your browser.
            </p>
            <Link href="/sign-in" className={link}>
              Go to sign in
            </Link>
          </>
        )}
      </main>
    </div>
  );
}
