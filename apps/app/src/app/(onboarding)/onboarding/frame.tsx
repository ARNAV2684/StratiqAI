'use client';
/**
 * The frame around every onboarding step (S4.2), in Nova's look from S2.3.1 (`/design/onboarding`):
 * Nova's orb, the stepper with each step's real state, the step's heading and its body, and Back.
 * Done and skipped steps are links; upcoming ones are not (S4.1.2).
 */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { OrbStill, StatusChip } from '@stratiq/ui/nova';
import { ArrowLeft, Check, Minus, clsx } from '@stratiq/ui/nova/kit';
import { LookToggle } from '@/components/look/look-toggle';
import {
  canOpen,
  STEPS,
  stepStatus,
  type Progress,
  type StepKey,
  type StepStatus,
} from '@/lib/onboarding/steps';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={72} />,
});

/** One step as the stepper shows it. `open`: it can be opened once it is done or skipped. */
export interface ShownStep {
  key: string;
  label: string;
  status: StepStatus;
  open: boolean;
}

const stepsOf = (progress: Progress): ShownStep[] =>
  STEPS.map(({ key, label }) => ({
    key,
    label,
    status: stepStatus(progress, key),
    open: key !== 'password' && canOpen(progress, key),
  }));

export function OnboardingFrame({
  current,
  heading,
  back,
  speaking = false,
  watching = false,
  base = '/onboarding',
  children,
  ...from
}: {
  current: StepKey | 'plan';
  heading: string;
  /** The step Back goes to, when there is one. */
  back?: StepKey | 'plan' | null;
  speaking?: boolean;
  /** Someone who can only watch: the steps aren't links. */
  watching?: boolean;
  /** Where the step links go: the design preview has its own pages. */
  base?: string;
  children: ReactNode;
} & (
  | { progress: Progress }
  /** The design preview's own steps, "Plan & card" among them, which the real flow doesn't have. */
  | { steps: readonly ShownStep[] }
)) {
  const steps = 'steps' in from ? from.steps : stepsOf(from.progress);
  // The heading takes focus when a step loads, so screen readers start at the new step (S2.3.1).
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), [current]);
  const index = steps.findIndex((s) => s.key === current);

  return (
    <main className="mx-auto max-w-3xl px-md pb-2xl pt-md">
      <div className="relative mb-md flex justify-center">
        <div className="h-[72px] w-[72px]" aria-hidden="true">
          <NovaOrb mood={speaking ? 'speaking' : 'idle'} size={72} />
        </div>
        <div className="absolute right-0 top-0">
          <LookToggle />
        </div>
      </div>
      <ol className="mb-md flex flex-wrap justify-center gap-2xs" aria-label="Onboarding steps">
        {steps.map((s, i) => {
          const { status } = s;
          const isCurrent = s.key === current;
          const open = !watching && !isCurrent && status !== 'todo' && s.open;
          const chip = (
            <span
              className={clsx(
                'flex min-h-[32px] items-center gap-2xs rounded-pill border px-sm text-xs',
                isCurrent
                  ? 'border-accent bg-accent-soft text-ink'
                  : status === 'done'
                    ? 'border-rule text-ink-2'
                    : 'border-rule text-muted',
              )}
            >
              {status === 'done' && <Check size={12} aria-hidden="true" className="text-ok" />}
              {status === 'skipped' && <Minus size={12} aria-hidden="true" />}
              <span className="num">{i + 1}</span> {s.label}
              {status === 'skipped' && <span className="sr-only">(skipped)</span>}
            </span>
          );
          return (
            <li key={s.key} data-step={s.key} data-status={isCurrent ? 'current' : status}>
              {open ? (
                <Link href={`${base}/${s.key}`} aria-label={`${s.label}, ${status}`}>
                  {chip}
                </Link>
              ) : (
                <span aria-current={isCurrent ? 'step' : undefined}>{chip}</span>
              )}
            </li>
          );
        })}
      </ol>
      <section className="panel p-xl" aria-labelledby="step-heading">
        <div className="mb-xs flex items-center justify-between gap-sm">
          <span className="num text-sm text-muted">
            Step {index + 1} of {steps.length}
          </span>
          {steps[index]?.status === 'skipped' && <StatusChip tone="mute">Skipped</StatusChip>}
        </div>
        <h1 id="step-heading" ref={headingRef} tabIndex={-1} className="mb-md text-3xl outline-none">
          {heading}
        </h1>
        {children}
        {back && (
          <div className="mt-xl border-t border-rule pt-md">
            <Link href={`${base}/${back}`} className="btn btn-quiet">
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
