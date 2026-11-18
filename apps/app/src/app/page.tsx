import Link from 'next/link';

export default function RootPage() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">StratiqAI</h1>
      <p className="mt-2 text-[var(--sq-color-text-muted)]">
        The client app. Placeholder routes until their sprints.
      </p>
      <ul className="mt-6 list-disc space-y-1 pl-6">
        <li>
          <Link className="underline" href="/sign-in">
            Sign in
          </Link>
        </li>
        <li>
          <Link className="underline" href="/onboarding">
            Onboarding
          </Link>
        </li>
        <li>
          <Link className="underline" href="/home">
            Dashboard
          </Link>
        </li>
        <li>
          <Link className="underline" href="/admin">
            Admin console
          </Link>
        </li>
        <li>
          <Link className="underline" href="/health">
            Health
          </Link>
        </li>
      </ul>
    </main>
  );
}
