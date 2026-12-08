import type { ReactNode } from 'react';
import { LookToggle } from '@/components/look/look-toggle';
import { Sky } from '@/components/look/sky';
import { AuthOrb } from '@/components/nova/auth-orb';

/** The signed-out pages (S2.3.2): one quiet, centred panel in Nova's look, with Nova's 3D orb above it. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-md py-2xl">
      <Sky />
      <div className="fixed right-md top-md">
        <LookToggle />
      </div>
      <div className="mb-lg flex flex-col items-center gap-xs">
        <AuthOrb />
        <span className="text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</span>
      </div>
      <main className="panel w-full max-w-sm p-lg">{children}</main>
      <p className="mt-lg max-w-sm text-center text-xs text-muted">
        Nova reads your numbers. It never changes your books.
      </p>
    </div>
  );
}
