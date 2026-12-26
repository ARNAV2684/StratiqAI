import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ResetTwoStep } from '@/components/admin/reset-two-step';
import { SignOutButton } from '@/components/sign-out-button';
import { EnterCode } from '@/components/two-step/enter-code';
import { IsOn } from '@/components/two-step/is-on';
import { ScanStep, SetUp } from '@/components/two-step/set-up';

export const metadata: Metadata = { title: 'Two-step sign-in · StratiqAI design' };

/** Not a real code: a made-up picture, so the page can be seen without a login. It scans to nothing. */
const cells = Array.from({ length: 21 * 21 }, (_, i) => [i % 21, Math.floor(i / 21)] as const)
  .filter(([x, y]) => (x * 7 + y * 11 + x * y) % 3 === 0)
  .map(([x, y]) => `<path d="M${x} ${y}h1v1h-1z"/>`)
  .join('');
const PICTURE = `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21">${cells}</svg>`)}`;

/**
 * Two-step sign-in's screens side by side (security sprint SEC3.A to SEC3.C). A design page: no sign-in, no data.
 * Its buttons post to the real actions, which find nobody signed in here and go to sign-in.
 */
export default function TwoStepDesign() {
  return (
    <div className="mx-auto grid max-w-4xl items-start gap-lg p-lg md:grid-cols-2">
      <Shown title="1 · Off: start here">
        <SetUp />
      </Shown>
      <Shown title="2 · Scan and prove it works">
        <ScanStep factorId="0fac0000-0000-4000-8000-000000000001" qr={PICTURE} secret="MADEUPKEYNOTREAL" />
      </Shown>
      <Shown title="3 · On">
        <IsOn home="/design/app" />
      </Shown>
      <Shown title="4 · Every sign-in after that">
        <EnterCode next={null} admin={false} />
      </Shown>
      <Shown title="5 · Off, and you need it to go on (SEC3.B)">
        <SetUp required />
        <div className="mt-md">
          <SignOutButton />
        </div>
      </Shown>
      <Shown title="6 · On, and it has to stay on (SEC3.B)">
        <IsOn home="/design/app" required />
      </Shown>
      <Shown title="7 · Admin console, a client's page: someone lost their phone (SEC3.C)">
        <ResetTwoStep
          companyId="0c000000-0000-4000-8000-000000000001"
          members={[
            { user_id: '0a000000-0000-4000-8000-000000000001', email: 'olga@acme.test', role: 'owner' },
            { user_id: '0a000000-0000-4000-8000-000000000002', email: 'cfo@firm.test', role: 'advisor' },
            { user_id: '0a000000-0000-4000-8000-000000000003', email: 'mia@acme.test', role: 'member' },
            { user_id: '0a000000-0000-4000-8000-000000000004', email: 'vic@acme.test', role: 'viewer' },
          ]}
          canReset
        />
      </Shown>
    </div>
  );
}

function Shown({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <p className="mb-xs text-xs text-muted">{title}</p>
      <div className="panel p-lg">{children}</div>
    </section>
  );
}
