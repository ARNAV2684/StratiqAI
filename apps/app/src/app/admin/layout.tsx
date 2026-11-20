import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Admin · StratiqAI', robots: { index: false, follow: false } };

/**
 * Everything under /admin wears Nova's look, kept simple, with a dark admin bar, so staff always know they are in the admin console
 * and not in a client's app (S3.4.1). The guard is in `(console)/layout.tsx`; the sign-in page
 * sits outside it.
 */
export default function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <div data-area="admin" className="min-h-screen bg-paper text-ink">
      {children}
    </div>
  );
}
