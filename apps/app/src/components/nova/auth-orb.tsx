'use client';
/**
 * Nova's 3D orb on the signed-out pages (S2.3.2; Arnav, 21 Nov 2026: the sign-in page should show "Nova,
 * the 3D … feature which we built", not a flat disc). Three.js loads after the page; the still disc shows
 * until then, and under reduced motion the orb holds still.
 */
import dynamic from 'next/dynamic';
import { OrbStill } from '@stratiq/ui/nova';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={88} />,
});

export function AuthOrb() {
  return (
    <div className="h-[88px] w-[88px]" aria-hidden="true">
      <NovaOrb mood="idle" size={88} />
    </div>
  );
}
