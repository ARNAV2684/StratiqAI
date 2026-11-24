'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { mockRunReader, type ReadingFact } from '@stratiq/mock-run';
import { LEAD_STAGES } from '@stratiq/db';
import { text, type FormState } from '@/lib/form-state';
import { getSession, type MemberSession } from '@/lib/auth/session';
import { APP_HOME } from '@/lib/auth/paths';
import { INTRO_COOKIE, INTRO_PATH, INTRO_SEEN } from '@/lib/intro';
import { practiceReading, type ReadingState } from '@/lib/onboarding/practice-reading';
import { getProgress, requireOnboardingEditor, saveCompany, saveProgress } from '@/lib/onboarding/progress';
import { canOpen, type OnboardingStepKey } from '@/lib/onboarding/steps';

/**
 * Onboarding's server actions (S4.2). Each checks the person may move onboarding forward (owner or
 * admin), checks the step may be opened yet, saves, and goes to the next step. The connections are
 * practice ones until S6 (Stripe) and S7 (QuickBooks); billing (S4.3) is set aside (Arnav, 24 Nov
 * 2026: "keep billing part side for now"), so the plan step is passed as skipped.
 */

const now = () => new Date().toISOString();
const go = (step: OnboardingStepKey): never => redirect(`/onboarding/${step}`);

async function editorAt(step: OnboardingStepKey) {
  const session = await requireOnboardingEditor();
  const progress = await getProgress(session.membership.company.id);
  if (!canOpen(progress, step)) redirect('/onboarding');
  return { session, progress };
}

// ----- 2 · Welcome --------------------------------------------------------------------------------

export async function continueWelcomeAction(): Promise<void> {
  const { session, progress } = await editorAt('welcome');
  if (!progress.welcome_seen_at) await saveProgress(session, { welcome_seen_at: now() });
  go('company');
}

// ----- 3 · Company details ------------------------------------------------------------------------

const WEBSITE = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#][^\s]*)?$/i;

export async function saveCompanyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session } = await editorAt('company');
  const name = text(formData, 'name', 160);
  const legalName = text(formData, 'legal_name', 200);
  const website = text(formData, 'website', 300);
  const stage = text(formData, 'stage', 20);
  const teamSize = text(formData, 'team_size', 7);
  const fiscal = Number(text(formData, 'fiscal_year_start_month', 2));
  const timezone = text(formData, 'timezone', 64);

  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = 'Enter your company name.';
  if (website && !WEBSITE.test(website)) fieldErrors.website = 'That doesn’t look like a web address.';
  if (stage && !(LEAD_STAGES as readonly string[]).includes(stage)) fieldErrors.stage = 'Choose a stage.';
  const team = teamSize ? Number(teamSize) : null;
  if (team !== null && (!Number.isInteger(team) || team < 1 || team > 100000))
    fieldErrors.team_size = 'Enter the number of people, for example 12.';
  if (!Number.isInteger(fiscal) || fiscal < 1 || fiscal > 12)
    fieldErrors.fiscal_year_start_month = 'Choose a month.';
  if (!timezone || !isTimeZone(timezone)) fieldErrors.timezone = 'Choose a time zone.';
  if (Object.keys(fieldErrors).length) return { error: 'Some details need a look.', fieldErrors };

  try {
    await saveCompany(session, {
      name,
      legal_name: legalName || null,
      website: website || null,
      stage: stage || null,
      team_size: team,
      fiscal_year_start_month: fiscal,
      timezone,
    });
    await saveProgress(session, { details_saved_at: now() });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'onboarding: company details not saved');
    return { error: 'Your details couldn’t be saved. Try again.' };
  }
  return go('plan');
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

// ----- 4 · Plan and card (billing set aside) ------------------------------------------------------

export async function continuePlanAction(): Promise<void> {
  const { session, progress } = await editorAt('plan');
  // No card can be added until billing is built, so the step is passed as skipped, never done.
  if (progress.plan_status === 'pending')
    await saveProgress(session, { plan_status: 'skipped', plan_at: now() });
  go('quickbooks');
}

// ----- 5 and 6 · The connections (practice ones until S6 and S7) ----------------------------------

const OUTCOMES = ['connected', 'failed', 'cancelled'] as const;
type Outcome = (typeof OUTCOMES)[number];
const outcomeOf = (formData: FormData): Outcome => {
  const value = text(formData, 'outcome', 12);
  return (OUTCOMES as readonly string[]).includes(value) ? (value as Outcome) : 'connected';
};

export async function connectQuickBooksAction(formData: FormData): Promise<void> {
  const { session } = await editorAt('quickbooks');
  const outcome = outcomeOf(formData);
  await saveProgress(session, { quickbooks_status: outcome, quickbooks_at: now() });
  if (outcome === 'connected') go('stripe');
  redirect(`/onboarding/quickbooks?result=${outcome}`);
}

export async function connectStripeAction(formData: FormData): Promise<void> {
  const { session } = await editorAt('stripe');
  const outcome = outcomeOf(formData);
  if (outcome !== 'connected') {
    await saveProgress(session, { stripe_status: outcome, stripe_at: now() });
    redirect(`/onboarding/stripe?result=${outcome}`);
  }
  await saveProgress(session, { stripe_status: 'connected', stripe_at: now(), ...startReading() });
  go('reading');
}

export async function skipStripeAction(): Promise<void> {
  const { session } = await editorAt('stripe');
  await saveProgress(session, { stripe_status: 'skipped', stripe_at: now(), ...startReading() });
  go('reading');
}

/** The first load starts once both connection steps are settled. */
const startReading = () => ({
  first_sync_status: 'running',
  first_sync_started_at: now(),
  first_sync_finished_at: null,
  reading: {},
});

// ----- 7 · Reading your books ---------------------------------------------------------------------

/**
 * Where the first load is. The screen asks every second. When the practice load has finished, it is
 * saved once (status, finish time and counts), which also records the time to first numbers (S4.6.3).
 * Anyone in the company may watch; only the progress row changes, and only to "done".
 */
export async function readingStatusAction(): Promise<ReadingState | null> {
  const session = await getSession();
  if (!session?.membership) return null;
  const progress = await getProgress(session.membership.company.id);
  if (!progress.first_sync_started_at) return null;
  const target = (await mockRunReader.latest(session.membership.company.id)).facts.reading;
  if (progress.first_sync_status === 'done')
    return practiceReading(asReading(progress.reading, target), new Date(0), new Date(), {
      stripe: progress.stripe_status === 'connected',
    });

  const state = practiceReading(target, new Date(progress.first_sync_started_at), new Date(), {
    stripe: progress.stripe_status === 'connected',
  });
  if (state.done && progress.first_sync_status === 'running') {
    await saveProgress(session as MemberSession, {
      first_sync_status: 'done',
      first_sync_finished_at: now(),
      reading: state.reading as unknown as Record<string, number>,
    });
  }
  return state;
}

/** The saved counts once the load is done (they were saved from the same model). */
function asReading(saved: unknown, fallback: ReadingFact): ReadingFact {
  return saved && typeof saved === 'object' && 'months_loaded' in saved ? (saved as ReadingFact) : fallback;
}

// ----- 8 · First look -----------------------------------------------------------------------------

export async function finishOnboardingAction(): Promise<void> {
  const { session } = await editorAt('first-look');
  const at = now();
  await saveProgress(session, { first_look_at: at });
  await saveCompany(session, { onboarding_completed_at: at, status: 'active' });
  // Then Nova's Wake and Boot once on this browser (S2.2.5), then the Command Center.
  const seen = (await cookies()).get(INTRO_COOKIE)?.value === INTRO_SEEN;
  redirect(seen ? APP_HOME : INTRO_PATH);
}
