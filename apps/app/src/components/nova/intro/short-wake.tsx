'use client';
/**
 * S9 chunk A · The short welcome for a real company (Arnav, 30 Nov 2026: "Show a short version"): Wake
 * and Boot tell the run's story from its facts (the overnight checks, the top alert, what was read), and a
 * real company's run doesn't carry them yet (chunk G). So Nova says hello and what happens next, with no
 * numbers, and opens the app.
 */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { OrbStill } from '@stratiq/ui/nova';
import { LookToggle } from '@/components/look/look-toggle';
import { Sky } from '@/components/look/sky';
import { useAppHref } from '../run-context';
import { markIntroSeen } from './intro-seen';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={140} />,
});

export function ShortWake({ founder }: { founder?: string }) {
  const href = useAppHref();
  return (
    <div className="relative grid min-h-dvh place-items-center px-md py-xl">
      <Sky />
      <div className="absolute left-lg top-lg text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</div>
      <div className="absolute right-md top-md">
        <LookToggle />
      </div>
      <div className="max-w-md text-center">
        <div className="mb-lg flex justify-center" aria-hidden="true">
          <NovaOrb mood="idle" size={140} />
        </div>
        <h1 className="text-[2.75rem] leading-[1.05] md:text-[3.25rem]">Your CFO messages you first.</h1>
        <p className="mt-md text-lg text-ink-2">
          {founder ? `Hi ${founder}.` : 'Hi.'} I’m Nova. I’m reading your books now: QuickBooks and Stripe,
          read-only.
        </p>
        <p className="mt-sm text-md text-ink-2">
          Once your numbers are ready, I’ll message you first each morning with what matters, in plain
          English.
        </p>
        <Link
          href={href('/command')}
          onClick={markIntroSeen}
          className="btn btn-primary mt-lg min-h-[44px] px-lg text-md"
        >
          Open your dashboard
        </Link>
      </div>
    </div>
  );
}
