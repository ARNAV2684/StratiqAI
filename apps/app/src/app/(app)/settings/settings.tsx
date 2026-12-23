import type { ReactNode } from 'react';
import Link from 'next/link';
import { PageHeader } from '@stratiq/ui/nova';
import { RateDigitsControl } from '@/components/nova/shell/rate-digits';
import { signInPathFor } from '@/lib/auth/paths';
import { TWO_STEP_PATH } from '@/lib/auth/two-step';
import { HideNumbers, LookPicker } from './display';

/**
 * Settings (S3): how StratiqAI looks to you, then the team. The signed-in app shows it at `/settings`. The
 * practice tour and the real-run preview show it too (S9.5.1, 3 Dec 2026: their menu's Settings opened "page not
 * found"), on a made-up company with no sign-in, so there the team's link leads to sign-in instead.
 *
 * The redesign, step 6: the look picker and "Hide numbers" join it, and the team is on the page (it keeps its own
 * page at `/settings/team` as well).
 */
export function Settings({ team, twoStep }: { team: ReactNode; twoStep?: ReactNode }) {
  return (
    <div className="stack">
      <PageHeader title="Settings" sub="How StratiqAI looks to you, and who else can see your numbers." />
      <LookPicker />
      <div className="row" style={{ ['--c' as string]: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <HideNumbers />
        {/* Polish item 8: a display choice, kept on this computer, so the practice tour has it too. */}
        <section className="panel card" aria-label="Display">
          <RateDigitsControl />
        </section>
      </div>
      {twoStep}
      {team}
    </div>
  );
}

/** Two-step sign-in, on or off (SEC3.A). Its own page does the work, because staff use it too. */
export function TwoStep({ on }: { on: boolean }) {
  return (
    <section className="panel card" aria-labelledby="two-step-heading">
      <div className="opt">
        <div>
          <h2 id="two-step-heading">Two-step sign-in</h2>
          <p className="sub">
            {on
              ? 'On. We ask for a code from your phone each time you sign in.'
              : 'Off. Add a code from your phone, so a stolen password isn’t enough.'}
          </p>
        </div>
        <Link href={TWO_STEP_PATH} className="btn">
          {on ? 'Manage' : 'Set up'}
        </Link>
      </div>
    </section>
  );
}

/** The practice tour's and the real-run preview's Settings. */
export function PracticeSettings() {
  return (
    <Settings
      twoStep={<TwoStep on={false} />}
      team={
        <>
          <div className="sec">
            <h2 id="team-heading">Team</h2>
            <p className="sub">Who can open your company in StratiqAI, and invites.</p>
          </div>
          <section className="panel card" aria-labelledby="team-heading">
            <p className="sub">This is a made-up company, so it has no team. Sign in to manage your own.</p>
            <Link href={signInPathFor('/settings/team')} className="btn mt-sm w-fit">
              Sign in to manage your team
            </Link>
          </section>
        </>
      }
    />
  );
}
