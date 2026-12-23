'use client';
/** Company details (S4.2.2). Errors show under their field; what was typed is kept. */
import { useActionState, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LEAD_STAGES, LEAD_STAGE_LABELS } from '@stratiq/db';
import type { FormState } from '@/lib/form-state';
import type { CompanyDetails } from '@/lib/onboarding/company-details';
import { saveCompanyAction } from '../actions';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const TIME_ZONES = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Australia/Sydney',
];

const noSubscription = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || null;

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2xs block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-2xs text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-2xs text-xs text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

/** What came back, with what was typed: React empties a form's boxes after each try. */
interface Attempt extends FormState {
  count: number;
  typed: Partial<Record<keyof CompanyDetails, string>>;
}

export function CompanyForm({
  company,
  saved,
  save = saveCompanyAction,
}: {
  company: CompanyDetails;
  saved: boolean;
  save?: typeof saveCompanyAction;
}) {
  const [state, action, pending] = useActionState<Attempt, FormData>(
    async (previous, formData) => ({
      ...(await save(previous, formData)),
      count: previous.count + 1,
      typed: Object.fromEntries(formData) as Attempt['typed'],
    }),
    { count: 0, typed: {} },
  );
  const { typed } = state;
  const errors = state.fieldErrors ?? {};
  // The time zone is pre-filled from the browser until the details are first saved (S2.3.1). The
  // server can't know it, so it renders the saved one and the browser swaps in its own.
  const browserZone = useSyncExternalStore(noSubscription, browserTimeZone, () => null);
  const [chosen, setChosen] = useState<string | null>(null);
  const timezone = chosen ?? (saved ? company.timezone : (browserZone ?? company.timezone));
  const zones = TIME_ZONES.includes(timezone) ? TIME_ZONES : [timezone, ...TIME_ZONES];
  const describedBy = (name: string) => (errors[name] ? `${name}-error` : undefined);

  return (
    <form action={action} className="space-y-md" noValidate>
      {state.error && (
        <p role="alert" className="rounded-chip border border-bad bg-bad-soft p-sm text-sm text-ink">
          {state.error}
        </p>
      )}
      <div key={state.count} className="space-y-md">
        <Field id="name" label="Company name" error={errors.name}>
          <input
            id="name"
            name="name"
            className="field w-full"
            defaultValue={typed.name ?? company.name}
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={describedBy('name')}
          />
        </Field>
        <Field id="legal_name" label="Legal name" hint="Optional, if it differs.">
          <input
            id="legal_name"
            name="legal_name"
            className="field w-full"
            defaultValue={typed.legal_name ?? company.legal_name ?? ''}
          />
        </Field>
        <Field id="website" label="Website" hint="Optional." error={errors.website}>
          <input
            id="website"
            name="website"
            className="field w-full"
            inputMode="url"
            defaultValue={typed.website ?? company.website ?? ''}
            aria-invalid={Boolean(errors.website)}
            aria-describedby={describedBy('website')}
          />
        </Field>
        <div className="grid gap-md sm:grid-cols-2">
          <Field id="stage" label="Stage" error={errors.stage}>
            <select
              id="stage"
              name="stage"
              className="field w-full"
              defaultValue={typed.stage ?? company.stage ?? ''}
            >
              <option value="">Choose…</option>
              {LEAD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field id="team_size" label="Team size" error={errors.team_size}>
            <input
              id="team_size"
              name="team_size"
              className="field w-full"
              inputMode="numeric"
              defaultValue={typed.team_size ?? company.team_size ?? ''}
              aria-invalid={Boolean(errors.team_size)}
              aria-describedby={describedBy('team_size')}
            />
          </Field>
          <Field
            id="fiscal_year_start_month"
            label="Your fiscal year starts in"
            error={errors.fiscal_year_start_month}
          >
            <select
              id="fiscal_year_start_month"
              name="fiscal_year_start_month"
              className="field w-full"
              defaultValue={typed.fiscal_year_start_month ?? company.fiscal_year_start_month}
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="timezone"
            label="Time zone"
            hint="When Nova’s morning email arrives."
            error={errors.timezone}
          >
            <select
              id="timezone"
              name="timezone"
              className="field w-full"
              value={timezone}
              onChange={(e) => setChosen(e.target.value)}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field id="currency" label="Currency" hint="StratiqAI V1 works in US dollars only.">
          <input id="currency" className="field w-full" value="US dollars" readOnly />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save and continue'}
      </button>
    </form>
  );
}
