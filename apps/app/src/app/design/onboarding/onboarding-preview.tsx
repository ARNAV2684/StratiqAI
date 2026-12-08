'use client';
/**
 * Onboarding in Nova's look (S2.3.1), as a clickable practice preview of the eight steps: set password →
 * welcome → company details → plan & card → QuickBooks → Stripe → reading your books → first look. The
 * screens are designed here; S4 builds their logic (state, saving, the real connections and billing).
 * Every figure is the practice run's. Nothing here is saved or sent.
 */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { SavedRun } from '@stratiq/mock-run';
import {
  ArrivesLater,
  MetricTile,
  OrbStill,
  ReadingBooks,
  StatusChip,
  monthCount,
  monthLong,
} from '@stratiq/ui/nova';
import { LookToggle } from '@/components/look/look-toggle';
import { Sky } from '@/components/look/sky';
import { ArrowLeft, ArrowRight, Check, ShieldCheck, clsx } from '@stratiq/ui/nova/kit';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={72} />,
});

const STEPS = [
  'Set password',
  'Welcome',
  'Company details',
  'Plan and card',
  'QuickBooks',
  'Stripe',
  'Reading your books',
  'First look',
] as const;

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-2xs block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-2xs block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function Connect({ name, reads }: { name: string; reads: string }) {
  return (
    <div className="space-y-md">
      <p className="text-md text-ink-2">
        Connect {name} once. Nova reads {reads}. It never changes anything in {name}.
      </p>
      <div className="flex items-center gap-xs text-sm text-ink">
        <ShieldCheck size={16} aria-hidden="true" className="text-ok" /> Read-only access
      </div>
      <button type="button" className="btn btn-primary" disabled>
        Connect {name}
      </button>
      <p className="text-xs text-muted">
        Practice preview: the real connection arrives in {name === 'Stripe' ? 'S6' : 'S7'}.
      </p>
    </div>
  );
}

export function OnboardingPreview({ run }: { run: SavedRun }) {
  const [step, setStep] = useState(0);
  const runway = run.results.find((r) => r.metric === 'projected_runway_month' && r.scenario === 'base');
  const n = run.results.find((r) => r.metric === 'projected_runway_months_from_now' && r.scenario === 'base');
  const t = run.facts.tiles;

  const body: ReactNode[] = [
    <div key="pw" className="space-y-md">
      <p className="text-md text-ink-2">Choose a password for {run.company.name}.</p>
      <Field label="New password" hint="At least 10 characters, with a number.">
        <input className="field w-full" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Type it again">
        <input className="field w-full" type="password" autoComplete="new-password" />
      </Field>
    </div>,
    <div key="hi" className="flex flex-col items-start gap-md">
      <p className="text-xl leading-snug text-ink">
        Hi, I’m Nova, your AI CFO. Connect your books and in about fifteen minutes I’ll tell you how long your
        money lasts, in plain English.
      </p>
      <p className="text-sm text-muted">Nova reads your numbers. It never changes your books.</p>
    </div>,
    <div key="co" className="space-y-md">
      <Field label="Company name">
        <input className="field w-full" defaultValue={run.company.name} />
      </Field>
      <Field label="Your fiscal year starts in">
        <select className="field w-full" defaultValue="January">
          {['January', 'April', 'July', 'October'].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Field>
      <Field label="Currency" hint="V1 works in US dollars.">
        <input className="field w-full" value="US dollars" readOnly />
      </Field>
    </div>,
    <ArrivesLater key="plan" title="Plan and card" when="S4.3, prices with the owner">
      Choosing a plan and adding a card come with billing. Prices aren’t shown until the owner decides them
      (DEC-16).
    </ArrivesLater>,
    <Connect key="qb" name="QuickBooks" reads="your ledger, accounts, vendors and reports" />,
    <Connect key="st" name="Stripe" reads="your customers, subscriptions, invoices and payouts" />,
    <div key="read" className="space-y-md">
      <p className="text-md text-ink-2">
        Nova is reading {run.facts.reading.months_loaded} months of your books and checking every row.
      </p>
      <ReadingBooks reading={run.facts.reading} />
    </div>,
    <div key="first" className="space-y-md">
      <p className="text-2xl leading-snug text-ink">
        Your money lasts until {monthLong(runway?.value ?? null)}.
      </p>
      <p className="text-md text-ink-2">That’s {monthCount(n?.value ?? null)} from now, on the base case.</p>
      <div className="panels sm:grid-cols-2">
        <MetricTile tile={t.cash!} />
        <MetricTile tile={t.mrr!} />
      </div>
      {/* The practice flow goes on to Nova's Wake, then Boot, then the Command Center (Arnav, 21 Nov 2026). */}
      <Link href="/design/intro/welcome" className="btn btn-primary">
        Open today’s briefing
      </Link>
    </div>,
  ];

  return (
    <main className="mx-auto max-w-3xl px-md py-2xl">
      <Sky />
      <div className="fixed right-md top-md">
        <LookToggle />
      </div>
      <div className="mb-lg flex flex-col items-center gap-xs text-center">
        <div className="h-[72px] w-[72px]" aria-hidden="true">
          <NovaOrb mood={step === 1 ? 'speaking' : 'idle'} size={72} />
        </div>
        <span className="text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</span>
        <StatusChip tone="arc">Practice preview of onboarding</StatusChip>
      </div>
      <ol className="mb-lg flex flex-wrap gap-2xs" aria-label="Onboarding steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={clsx(
                'flex min-h-[32px] items-center gap-2xs rounded-pill border px-sm text-xs',
                i === step
                  ? 'border-accent bg-accent-soft text-ink'
                  : i < step
                    ? 'border-rule text-ink-2'
                    : 'border-rule text-muted',
              )}
            >
              {i < step && <Check size={12} aria-hidden="true" className="text-ok" />}
              <span className="num">{i + 1}</span> {s}
            </button>
          </li>
        ))}
      </ol>
      <section className="panel p-xl">
        <h1 className="mb-md text-3xl">{STEPS[step]}</h1>
        {body[step]}
        <div className="mt-xl flex items-center justify-between gap-sm border-t border-rule pt-md">
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back
          </button>
          <span className="num text-sm text-muted">
            Step {step + 1} of {STEPS.length}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            disabled={step === STEPS.length - 1}
          >
            Continue <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>
  );
}
