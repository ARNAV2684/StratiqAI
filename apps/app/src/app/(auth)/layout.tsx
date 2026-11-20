import type { ReactNode } from 'react';
import { OrbStill } from '@stratiq/ui/nova';

/** The signed-out pages (S2.3.2): one quiet, centred panel in Nova's look, with Nova's orb above it. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-md py-2xl">
      <div className="mb-lg flex items-center gap-sm">
        <OrbStill size={28} />
        <span className="text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</span>
      </div>
      <main className="panel w-full max-w-sm p-lg">{children}</main>
      <p className="mt-lg max-w-sm text-center text-xs text-muted">
        Nova reads your numbers. It never changes your books.
      </p>
    </div>
  );
}
