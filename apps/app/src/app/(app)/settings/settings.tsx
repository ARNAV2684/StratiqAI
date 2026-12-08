import Link from 'next/link';
import { card, muted } from '@/components/styles';
import { signInPathFor } from '@/lib/auth/paths';
import { RateDigitsControl } from '@/components/nova/shell/rate-digits';

const sections = [
  { href: '/settings/team', title: 'Team', body: 'Who can open your company in StratiqAI, and invites.' },
];

/**
 * Settings (S3): the list of settings sections. The signed-in app shows it at `/settings`. The practice tour
 * and the real-run preview show it too (S9.5.1, 3 Dec 2026: their menu's Settings opened "page not found"),
 * on a made-up company with no sign-in, so there each section leads to sign-in instead.
 *
 * A plain box, not `<main>`: Nova's shell already holds the page's one `<main>`.
 */
export function Settings({ practice = false }: { practice?: boolean }) {
  return (
    <div className="max-w-3xl">
      <div className="page-head">
        <h1 className="text-[1.625rem] md:text-[1.875rem]">Settings</h1>
        {practice && (
          <p className={`mt-2 text-sm ${muted}`}>
            This is a made-up company, so there is nothing to change here. Sign in to manage your own team.
          </p>
        )}
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {sections.map((s) => (
          <li key={s.href}>
            <Link
              href={practice ? signInPathFor(s.href) : s.href}
              className={`block ${card} hover:border-accent`}
            >
              <span className="font-semibold">{s.title}</span>
              <span className={`mt-1 block text-sm ${muted}`}>{s.body}</span>
            </Link>
          </li>
        ))}
      </ul>
      {/* Polish item 8: a display choice, kept on this computer, so the practice tour has it too. */}
      <section className={`mt-6 ${card}`} aria-label="Display">
        <RateDigitsControl />
      </section>
    </div>
  );
}

/** The practice tour's and the real-run preview's Settings. */
export function PracticeSettings() {
  return <Settings practice />;
}
