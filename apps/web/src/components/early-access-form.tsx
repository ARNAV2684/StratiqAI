'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { track } from '@/lib/analytics';
import { checkLead, LIMITS, PLAN_INTERESTS, STAGES, type LeadErrors, type LeadField } from '@/lib/lead';
import type { PlanId } from '@/lib/plans';

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'too-many';

// The order fields appear in, so the first one with an error can be focused.
const FIELD_ORDER: LeadField[] = [
  'name',
  'work_email',
  'company',
  'stage',
  'plan_interest',
  'heard_from',
  'challenge',
];

/**
 * The early-access form (W2.2). It posts JSON to the website's own /api/early-access route,
 * which forwards to the app. Field names follow the lead form contract in docs/api/leads.md.
 */
export function EarlyAccessForm({
  initialPlan,
  initialEmail = '',
  contactEmail,
}: {
  initialPlan?: PlanId;
  initialEmail?: string;
  contactEmail: string;
}) {
  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<LeadErrors>({});
  const [challengeLength, setChallengeLength] = useState(0);
  const startedAt = useRef(0);
  const started = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const thanksRef = useRef<HTMLDivElement>(null);
  const problemRef = useRef<HTMLDivElement>(null);

  // When the form was first shown. The app treats a submit faster than 2 seconds as a bot.
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (status === 'sent') thanksRef.current?.focus();
    if (status === 'failed' || status === 'too-many') problemRef.current?.focus();
  }, [status]);

  function focusFirstError(found: LeadErrors) {
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  function onFirstInput() {
    if (started.current) return;
    started.current = true;
    track('early_access_form_started');
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;

    const data = new FormData(event.currentTarget);
    const checked = checkLead({
      name: data.get('name'),
      work_email: data.get('work_email'),
      company: data.get('company'),
      stage: data.get('stage'),
      plan_interest: data.get('plan_interest'),
      heard_from: data.get('heard_from'),
      challenge: data.get('challenge'),
      loi_interest: data.get('loi_interest') === 'on',
      website: data.get('website'),
      started_at: startedAt.current,
    });

    if (!checked.ok) {
      setErrors(checked.errors);
      setStatus('idle');
      focusFirstError(checked.errors);
      return;
    }

    setErrors({});
    setStatus('sending');
    try {
      const response = await fetch('/api/early-access', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(checked.lead),
      });
      if (response.status === 201) {
        setStatus('sent');
        track('early_access_form_sent');
        return;
      }
      if (response.status === 400) {
        const body = (await response.json().catch(() => null)) as { errors?: LeadErrors } | null;
        const found = body?.errors ?? {};
        if (Object.keys(found).length > 0) {
          setErrors(found);
          setStatus('idle');
          focusFirstError(found);
          return;
        }
      }
      setStatus(response.status === 429 ? 'too-many' : 'failed');
      track('early_access_form_failed');
    } catch {
      setStatus('failed');
      track('early_access_form_failed');
    }
  }

  if (status === 'sent') {
    return (
      <div
        ref={thanksRef}
        tabIndex={-1}
        role="status"
        className="rounded-[14px] border border-rule bg-paper-2 p-lg md:p-xl"
        data-testid="early-access-thanks"
      >
        <h2 className="h-section">Thanks. We have your details.</h2>
        <p className="mt-3 text-lg">A person from our team will reply by email.</p>
        <p className="muted mt-3">
          In the meantime, you can read{' '}
          <Link href="/how-it-works" className="link">
            how StratiqAI works
          </Link>
          .
        </p>
      </div>
    );
  }

  const describedBy = (field: LeadField, hint?: boolean) =>
    [errors[field] ? `${field}-error` : null, hint ? `${field}-hint` : null].filter(Boolean).join(' ') ||
    undefined;

  const fieldError = (field: LeadField) =>
    errors[field] ? (
      <p id={`${field}-error`} className="field-error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onInput={onFirstInput}
      noValidate
      className="space-y-5 rounded-[14px] border border-rule bg-paper-2 p-lg md:p-xl"
      aria-label="Early access"
      data-testid="early-access-form"
    >
      <p className="muted text-sm">Fields marked “required” must be filled in.</p>

      <div>
        <label htmlFor="name" className="field-label">
          Your name <span className="muted font-normal">(required)</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          maxLength={LIMITS.nameMax}
          className="field-input"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy('name')}
        />
        {fieldError('name')}
      </div>

      <div>
        <label htmlFor="work_email" className="field-label">
          Work email <span className="muted font-normal">(required)</span>
        </label>
        <input
          id="work_email"
          name="work_email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={initialEmail}
          required
          maxLength={LIMITS.emailMax}
          className="field-input"
          aria-invalid={errors.work_email ? true : undefined}
          aria-describedby={describedBy('work_email')}
        />
        {fieldError('work_email')}
      </div>

      <div>
        <label htmlFor="company" className="field-label">
          Company <span className="muted font-normal">(required)</span>
        </label>
        <input
          id="company"
          name="company"
          type="text"
          autoComplete="organization"
          required
          maxLength={LIMITS.companyMax}
          className="field-input"
          aria-invalid={errors.company ? true : undefined}
          aria-describedby={describedBy('company')}
        />
        {fieldError('company')}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="stage" className="field-label">
            Stage <span className="muted font-normal">(required)</span>
          </label>
          <select
            id="stage"
            name="stage"
            required
            defaultValue=""
            className="field-input"
            aria-invalid={errors.stage ? true : undefined}
            aria-describedby={describedBy('stage')}
          >
            <option value="" disabled>
              Choose one
            </option>
            {STAGES.map((stage) => (
              <option key={stage.value} value={stage.value}>
                {stage.label}
              </option>
            ))}
          </select>
          {fieldError('stage')}
        </div>

        <div>
          <label htmlFor="plan_interest" className="field-label">
            Plan you are interested in
          </label>
          <select
            id="plan_interest"
            name="plan_interest"
            defaultValue={initialPlan ?? ''}
            className="field-input"
            aria-invalid={errors.plan_interest ? true : undefined}
            aria-describedby={describedBy('plan_interest')}
          >
            <option value="">Not sure yet</option>
            {PLAN_INTERESTS.map((plan) => (
              <option key={plan.value} value={plan.value}>
                {plan.label}
              </option>
            ))}
          </select>
          {fieldError('plan_interest')}
        </div>
      </div>

      <div>
        <label htmlFor="heard_from" className="field-label">
          How did you hear about us?
        </label>
        <input
          id="heard_from"
          name="heard_from"
          type="text"
          maxLength={LIMITS.heardFromMax}
          className="field-input"
          aria-invalid={errors.heard_from ? true : undefined}
          aria-describedby={describedBy('heard_from')}
        />
        {fieldError('heard_from')}
      </div>

      <div>
        <label htmlFor="challenge" className="field-label">
          What is your biggest finance challenge right now?
        </label>
        <textarea
          id="challenge"
          name="challenge"
          rows={4}
          maxLength={LIMITS.challengeMax}
          className="field-input"
          onChange={(event) => setChallengeLength(event.target.value.length)}
          aria-invalid={errors.challenge ? true : undefined}
          aria-describedby={describedBy('challenge', true)}
        />
        <p id="challenge-hint" className="field-hint">
          {challengeLength.toLocaleString('en-US')} of {LIMITS.challengeMax.toLocaleString('en-US')}{' '}
          characters
        </p>
        {fieldError('challenge')}
      </div>

      <div className="flex items-start gap-3">
        <input
          id="loi_interest"
          name="loi_interest"
          type="checkbox"
          className="mt-1 size-5 shrink-0 accent-accent"
          aria-describedby="loi_interest-hint"
        />
        <div>
          <label htmlFor="loi_interest" className="font-semibold">
            I&apos;m open to signing a non-binding letter of intent
          </label>
          <p id="loi_interest-hint" className="field-hint">
            Not a contract. It tells us you are serious and helps us plan.
          </p>
        </div>
      </div>

      {/* Honeypot: hidden from people and from assistive technology. Bots fill it; people never see it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website (leave this empty)</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {status === 'failed' || status === 'too-many' ? (
        <div
          ref={problemRef}
          tabIndex={-1}
          role="alert"
          className="notice notice-error"
          data-testid="early-access-problem"
        >
          {status === 'too-many' ? (
            <p>That is a lot of tries in a short time. Wait a minute, then try again.</p>
          ) : (
            <p>
              We couldn&apos;t send this. Your answers are still here. Try again in a moment, or email us at{' '}
              <a className="link" href={`mailto:${contactEmail}`}>
                {contactEmail}
              </a>
              .
            </p>
          )}
        </div>
      ) : null}

      <div>
        <button
          type="submit"
          className="btn btn-primary w-full sm:w-auto"
          aria-disabled={status === 'sending'}
        >
          {status === 'sending' ? 'Sending…' : 'Send'}
        </button>
        <p className="field-hint">
          By sending this you agree to our{' '}
          <Link href="/legal/privacy" className="link">
            privacy policy
          </Link>
          .
        </p>
      </div>

      <noscript>
        <p className="notice">
          This form needs JavaScript. You can also email us at{' '}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      </noscript>
    </form>
  );
}
