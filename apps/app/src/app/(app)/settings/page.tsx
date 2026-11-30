import Link from 'next/link';
import { card, muted } from '@/components/styles';

const sections = [
  { href: '/settings/team', title: 'Team', body: 'Who can open your company in StratiqAI, and invites.' },
  {
    href: '/settings/nova-usage',
    title: 'Nova usage',
    body: 'Questions to Nova this month, what they cost and how the answers did.',
  },
];

export default function SettingsPage() {
  return (
    <main className="max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {sections.map((s) => (
          <li key={s.href}>
            <Link href={s.href} className={`block ${card} hover:border-accent`}>
              <span className="font-semibold">{s.title}</span>
              <span className={`mt-1 block text-sm ${muted}`}>{s.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
