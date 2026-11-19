import type { ReactNode } from 'react';

/** The signed-out pages share one quiet, centred layout. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="w-full max-w-sm rounded-[var(--sq-radius)] border border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] p-6">
        {children}
      </main>
    </div>
  );
}
