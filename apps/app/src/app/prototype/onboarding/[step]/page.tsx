'use client';

import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Banner,
  Card,
  ConnectButton,
  Num,
  PRACTICE_BANNER_TEXT,
  PRODUCT_NAME,
  PrivacyToggle,
  Select,
  StatusPill,
  Stepper,
  TextField,
  buttonClass,
  formatMoney,
  formatMonth,
} from '@stratiq/ui';
import type { ConnectStatus, StepState } from '@stratiq/ui';
import { billing, company, headline } from '../../mock-data';

const steps = [
  { id: 'password', label: 'Set password' },
  { id: 'welcome', label: 'Welcome' },
  { id: 'company', label: 'Company details' },
  { id: 'plan', label: 'Plan & card' },
  { id: 'quickbooks', label: 'Connect QuickBooks' },
  { id: 'stripe', label: 'Connect Stripe' },
  { id: 'reading', label: 'Reading your books' },
  { id: 'first-look', label: 'First look' },
] as const;
type StepId = (typeof steps)[number]['id'];
type View = 'normal' | 'skipped' | 'error';

/** Which prototype states each step can show (docs/design/screens/onboarding.md). */
const views: Record<StepId, View[]> = {
  password: ['normal', 'error'],
  welcome: ['normal'],
  company: ['normal', 'error'],
  plan: ['normal', 'skipped', 'error'],
  quickbooks: ['normal', 'error'],
  stripe: ['normal', 'skipped', 'error'],
  reading: ['normal', 'error'],
  'first-look': ['normal', 'skipped'],
};

const viewLabel: Record<View, string> = { normal: 'Normal', skipped: 'Skipped', error: 'Error' };

function Next({ to, children, secondary }: { to: string; children: ReactNode; secondary?: boolean }) {
  return (
    <Link
      className={buttonClass(secondary ? 'ghost' : 'primary')}
      href={to}
      data-testid={secondary ? undefined : 'onboarding-next'}
    >
      {children}
    </Link>
  );
}

function Progress({ label, state }: { label: string; state: 'done' | 'reading' | 'failed' | 'waiting' }) {
  const tone = { done: 'good', reading: 'info', failed: 'bad', waiting: 'neutral' } as const;
  const word = { done: 'Done', reading: 'Reading…', failed: 'Failed', waiting: 'Waiting' } as const;
  return (
    <li
      className="flex items-center justify-between gap-3 py-2"
      style={{ borderTop: '1px solid var(--sq-color-border)' }}
    >
      <span>{label}</span>
      <StatusPill tone={tone[state]}>{word[state]}</StatusPill>
    </li>
  );
}

export default function OnboardingStepPage() {
  const params = useParams<{ step: string }>();
  const index = steps.findIndex((s) => s.id === params.step);
  if (index === -1) notFound();
  // The key resets the step's own state (the chosen view, the connect button) on every step.
  return <StepScreen key={params.step} index={index} />;
}

function StepScreen({ index }: { index: number }) {
  const [view, setView] = useState<View>('normal');
  const [connect, setConnect] = useState<ConnectStatus>('idle');
  const step = steps[index] as (typeof steps)[number];
  const nextHref = steps[index + 1] ? `/prototype/onboarding/${steps[index + 1]?.id}` : '/prototype/home';
  const allowed = views[step.id];
  const shown: View = allowed.includes(view) ? view : 'normal';
  const error = shown === 'error';
  const skipped = shown === 'skipped';

  const stepperSteps = steps.map((s, i) => {
    let state: StepState = i < index ? 'done' : i === index ? 'current' : 'upcoming';
    if (i === index && error) state = 'error';
    if (i === index && skipped && step.id !== 'first-look') state = 'skipped';
    if (step.id === 'first-look' && skipped && (s.id === 'plan' || s.id === 'stripe')) state = 'skipped';
    return { id: s.id, label: s.label, state, href: `/prototype/onboarding/${s.id}` };
  });

  const fakeConnect = () => {
    setConnect('connecting');
    setTimeout(() => setConnect('connected'), 1000);
  };

  let body: ReactNode;
  switch (step.id) {
    case 'password':
      body = (
        <>
          <h1 className="sq-page-header__title">Set your password</h1>
          <p className="sq-muted">You were invited to {PRODUCT_NAME} as priya@northwindlabs.example.</p>
          {error ? (
            <Banner tone="error">
              This invite link has expired. Links last 7 days. Ask your StratiqAI contact for a new one.
            </Banner>
          ) : null}
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="At least 12 characters."
            error={error ? 'Use at least 12 characters.' : undefined}
          />
          <TextField label="Type it again" type="password" autoComplete="new-password" />
          <div>
            <Next to={nextHref}>Set password and continue</Next>
          </div>
        </>
      );
      break;
    case 'welcome':
      body = (
        <>
          <h1 className="sq-page-header__title">Welcome to {PRODUCT_NAME}</h1>
          <p>
            In about ten minutes you will see your cash, your runway and your revenue in one place, with an AI
            CFO that answers from your real numbers.
          </p>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>Tell us about your company.</li>
            <li>Confirm your plan (the card is optional for now).</li>
            <li>Connect QuickBooks, then Stripe. Both are read-only.</li>
            <li>We read your books and show you a first look.</li>
          </ol>
          <div>
            <Next to={nextHref}>Let&apos;s go</Next>
          </div>
        </>
      );
      break;
    case 'company':
      body = (
        <>
          <h1 className="sq-page-header__title">Company details</h1>
          <p className="sq-muted">So your numbers carry the right name, year and time zone.</p>
          <TextField
            label="Company name"
            defaultValue={error ? '' : company.name}
            error={error ? 'Enter your company name.' : undefined}
          />
          <TextField label="Legal name" optional defaultValue={company.legalName} />
          <Select
            label="Fiscal year starts in"
            defaultValue="January"
            options={['January', 'April', 'July', 'October'].map((m) => ({ value: m, label: m }))}
          />
          <Select
            label="Time zone"
            defaultValue="America/New_York"
            options={[
              { value: 'America/New_York', label: 'Eastern Time (New York)' },
              { value: 'America/Chicago', label: 'Central Time (Chicago)' },
              { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
            ]}
          />
          <div>
            <Next to={nextHref}>Continue</Next>
          </div>
        </>
      );
      break;
    case 'plan':
      body = (
        <>
          <h1 className="sq-page-header__title">Your StratiqAI plan</h1>
          <p className="sq-muted">
            This is what you pay StratiqAI. It has nothing to do with the Stripe account you will connect
            later.
          </p>
          <Card
            level={3}
            title={`${billing.plan} · ${billing.price}`}
            description="The plan your team at StratiqAI agreed with you."
          >
            <p className="sq-small">Free until 5 Dec 2026. Cancel any time.</p>
          </Card>
          {error ? (
            <Banner tone="error">Your card was declined. Try another card, or add one later.</Banner>
          ) : null}
          {skipped ? (
            <Banner tone="warn">
              You chose to add a card later. We will remind you in Action required. Nothing is charged.
            </Banner>
          ) : (
            <TextField
              label="Card number"
              inputMode="numeric"
              placeholder="Prototype only: do not type a real card"
              hint="In the real app a secure card form appears here."
              error={error ? 'This card was declined.' : undefined}
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Next to={nextHref}>{skipped ? 'Continue without a card' : 'Save card and continue'}</Next>
            {skipped ? null : (
              <button type="button" className={buttonClass('ghost')} onClick={() => setView('skipped')}>
                Add a card later
              </button>
            )}
          </div>
        </>
      );
      break;
    case 'quickbooks':
      body = (
        <>
          <h1 className="sq-page-header__title">Connect QuickBooks</h1>
          <p className="sq-muted">
            We read your accounts and transactions to work out cash, burn and runway. Read-only: we never
            change your books.
          </p>
          {error ? (
            <Banner tone="error">
              Access was not granted. QuickBooks told us the request was declined. Try again and choose
              &quot;Connect&quot; on the Intuit screen.
            </Banner>
          ) : null}
          <div>
            <ConnectButton
              provider="quickbooks"
              status={error && connect === 'idle' ? 'error' : connect}
              onConnect={fakeConnect}
            />
          </div>
          <p className="sq-muted sq-small">
            QuickBooks is needed to finish setup. You can stop here and come back.
          </p>
          <div className="flex flex-wrap gap-2">
            <Next to={nextHref}>Continue</Next>
            <Next to="/prototype/onboarding/quickbooks" secondary>
              Save and finish later
            </Next>
          </div>
        </>
      );
      break;
    case 'stripe':
      body = (
        <>
          <h1 className="sq-page-header__title">Connect Stripe</h1>
          <p className="sq-muted">
            Let StratiqAI read your Stripe account to work out MRR, churn and your customers. Read-only. This
            is your own Stripe, not your StratiqAI plan.
          </p>
          {error ? (
            <Banner tone="error">The connection timed out. Stripe did not answer in time. Try again.</Banner>
          ) : null}
          {skipped ? (
            <Banner tone="warn">
              Stripe is skipped. Revenue will show a &quot;Connect Stripe&quot; message until you connect it
              from Connections.
            </Banner>
          ) : (
            <div>
              <ConnectButton
                provider="stripe"
                status={error && connect === 'idle' ? 'error' : connect}
                onConnect={fakeConnect}
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Next to={nextHref}>{skipped ? 'Continue without Stripe' : 'Continue'}</Next>
            {skipped ? null : (
              <button type="button" className={buttonClass('ghost')} onClick={() => setView('skipped')}>
                I don&apos;t use Stripe
              </button>
            )}
          </div>
        </>
      );
      break;
    case 'reading':
      body = (
        <>
          <h1 className="sq-page-header__title">We&apos;re reading your books</h1>
          <p className="sq-muted">
            The first read covers the last 24 months. It usually takes a few minutes. You can close this page.
            We&apos;ll email you when it&apos;s ready.
          </p>
          {error ? (
            <Banner
              tone="error"
              action={
                <button type="button" className="sq-link-button" onClick={() => setView('normal')}>
                  Try again
                </button>
              }
            >
              We could not finish reading Stripe. QuickBooks is done. Your QuickBooks numbers are safe.
            </Banner>
          ) : null}
          <Card level={3} title="QuickBooks">
            <ul>
              <Progress label="Accounts" state="done" />
              <Progress label="Transactions, 24 months" state="done" />
              <Progress label="Profit and loss" state="reading" />
            </ul>
          </Card>
          <Card level={3} title="Stripe">
            <ul>
              <Progress label="Customers" state={error ? 'failed' : 'done'} />
              <Progress label="Subscriptions" state={error ? 'waiting' : 'reading'} />
              <Progress label="Invoices" state="waiting" />
            </ul>
          </Card>
          <div>
            <Next to={nextHref}>{error ? 'Continue with QuickBooks only' : 'See your first look'}</Next>
          </div>
        </>
      );
      break;
    case 'first-look':
      body = (
        <>
          <h1 className="sq-page-header__title">Your first look</h1>
          <p className="sq-muted">Three numbers to start with. Everything else is one click away.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card level={3} title="Cash in the bank">
              <p style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <Num>{formatMoney(headline.cash)}</Num>
              </p>
            </Card>
            <Card level={3} title="Cash runs out in">
              <p style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                <Num>{formatMonth(headline.projectedRunwayMonth, { long: true })}</Num>
              </p>
            </Card>
            <Card level={3} title="Monthly recurring revenue">
              {skipped ? (
                <p className="sq-muted sq-small">Connect Stripe to see MRR.</p>
              ) : (
                <p style={{ fontSize: 'var(--sq-text-xl)', fontWeight: 'var(--sq-weight-bold)' }}>
                  <Num>{formatMoney(headline.mrr)}</Num>
                </p>
              )}
            </Card>
          </div>
          {skipped ? (
            <Banner tone="warn">
              You skipped the card and Stripe. Both are waiting for you in Action required.
            </Banner>
          ) : null}
          <div>
            <Next to="/prototype/home">Go to Home</Next>
          </div>
        </>
      );
      break;
  }

  return (
    <div className="sq-standalone sq-shell">
      <Banner tone="practice" className="justify-center">
        {PRACTICE_BANNER_TEXT} · prototype on mock numbers
      </Banner>
      <header
        className="flex items-center justify-between gap-3 px-4 py-3"
        style={{ background: 'var(--sq-color-surface)', borderBottom: '1px solid var(--sq-color-border)' }}
      >
        <span className="sq-shell__brand" style={{ padding: 0 }}>
          {PRODUCT_NAME}
        </span>
        <div className="flex items-center gap-2">
          <span className="sq-muted sq-small">
            Step {index + 1} of {steps.length}
          </span>
          <PrivacyToggle />
        </div>
      </header>
      <main className="sq-page sq-page--narrow">
        <Stepper label="Onboarding steps" steps={stepperSteps} />
        <Card>
          <div className="flex flex-col gap-4">{body}</div>
        </Card>
        {allowed.length > 1 ? (
          <aside
            aria-label="Prototype controls"
            className="flex flex-wrap items-center gap-2"
            style={{
              padding: 'var(--sq-space-3)',
              border: '1px dashed var(--sq-color-border-strong)',
              borderRadius: 'var(--sq-radius)',
            }}
          >
            <span className="sq-muted sq-small">Prototype only · show this step as:</span>
            {allowed.map((v) => (
              <button
                key={v}
                type="button"
                className="sq-chip sq-chip--button"
                aria-pressed={shown === v}
                onClick={() => {
                  setView(v);
                  setConnect('idle');
                }}
              >
                {viewLabel[v]}
              </button>
            ))}
          </aside>
        ) : null}
      </main>
    </div>
  );
}
