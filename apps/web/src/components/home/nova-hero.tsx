'use client';
/**
 * Home's hero picture (S2.7.1, with Wake's moment from S2.6.20; Arnav, 21 Nov 2026: "First sign-in +
 * website"): Nova's 3D orb and the morning message it sends, on the practice company's run.
 */
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { OrbStill, monthLong } from '@stratiq/ui/nova';
import type { HomeFacts } from '@/lib/home-facts';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={260} />,
});

export function NovaHero({ facts }: { facts: Pick<HomeFacts, 'cases' | 'trust' | 'top'> }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    // Nova perks up as its message lands, then settles.
    const on = setTimeout(() => setSpeaking(true), 900);
    const off = setTimeout(() => setSpeaking(false), 2600);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, []);
  const lines = [
    `Good morning! Books synced overnight, all ${facts.trust.checks_passed} checks passed.`,
    `Your money lasts until ${monthLong(facts.cases.base.month)}.`,
    `One thing needs you today: ${(facts.top?.title ?? 'nothing urgent').replace(/^./, (c) => c.toLowerCase())}.`,
  ];
  return (
    <div data-practice className="relative mx-auto flex w-full max-w-md flex-col items-center">
      <div className="grid h-[260px] w-[260px] place-items-center" aria-hidden="true">
        <NovaOrb mood={speaking ? 'speaking' : 'idle'} size={260} />
      </div>
      <figure className="panel -mt-md w-full p-md shadow-[0_18px_48px_-24px_oklch(19%_0.012_260/0.35)]">
        <figcaption className="mb-xs flex items-center justify-between gap-xs text-xs">
          <span>
            <span className="font-medium text-ink">Nova</span> <span className="text-muted">your AI CFO</span>
          </span>
          <span className="text-muted">7:04 AM</span>
        </figcaption>
        {lines.map((l, i) => (
          <p
            key={l}
            className={i === 1 ? 'mt-2xs text-md font-medium text-ink' : 'mt-2xs text-sm text-ink-2'}
          >
            {l}
          </p>
        ))}
      </figure>
      <p className="mt-sm text-xs text-muted">A practice company’s books. The product, not a mock-up.</p>
    </div>
  );
}
