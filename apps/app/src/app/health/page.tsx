import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { env } from '@/env';
import { checkHealth, overall } from '@/lib/health';
import { isLocalHost } from '@/lib/health-access';

export const dynamic = 'force-dynamic';

const dot: Record<string, string> = { up: '#15803d', down: '#b91c1c', off: '#a8a29e' };
const word: Record<string, string> = { up: 'Up', down: 'Down', off: 'Off' };

export default async function HealthPage() {
  // The table says which keys are configured, so it only shows on a local host (ST1.B.4).
  if (!isLocalHost((await headers()).get('host'))) notFound();
  const services = await checkHealth(env());
  const state = overall(services);
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Health</h1>
      <p className="mt-1 text-[var(--sq-color-text-muted)]" data-testid="health-overall">
        {state === 'ok' ? 'Every local service is up.' : 'Something is down. See the rows marked Down.'}
      </p>
      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--sq-color-border)] text-left">
            <th className="py-2 pr-4 font-medium">Service</th>
            <th className="py-2 pr-4 font-medium">State</th>
            <th className="py-2 font-medium">Detail</th>
          </tr>
        </thead>
        <tbody>
          {services.map((s) => (
            <tr key={s.name} className="border-b border-[var(--sq-color-border)]" data-state={s.state}>
              <td className="py-2 pr-4">
                {s.url ? (
                  <a className="underline" href={s.url}>
                    {s.name}
                  </a>
                ) : (
                  s.name
                )}
              </td>
              <td className="py-2 pr-4 whitespace-nowrap">
                <span aria-hidden style={{ color: dot[s.state] }}>
                  ●
                </span>{' '}
                {word[s.state]}
              </td>
              <td className="py-2 text-[var(--sq-color-text-muted)]">{s.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs text-[var(--sq-color-text-muted)]">
        “Off” means an adapter whose key isn’t set yet. It does nothing and is not a failure.
      </p>
    </main>
  );
}
