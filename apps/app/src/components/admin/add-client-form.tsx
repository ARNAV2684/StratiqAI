'use client';
/** "Add client" (24 Dec 2026). Errors show under their box, and what was typed is kept. */
import { useActionState, type ReactNode } from 'react';
import { LEAD_STAGES, LEAD_STAGE_LABELS, PLAN_CODES, PLAN_LABELS } from '@stratiq/db';
import { alertError } from '@/components/styles';
import type { FormState } from '@/lib/form-state';
import { a } from './ui';

type Name = 'company' | 'name' | 'email' | 'stage' | 'plan';

/** What came back, with what was typed: React empties a form's boxes after each try. */
interface Attempt extends FormState {
  count: number;
  typed: Partial<Record<Name, string>>;
}

export function AddClientForm({ add }: { add: (state: FormState, data: FormData) => Promise<FormState> }) {
  const [{ error, fieldErrors = {}, typed, count }, action, pending] = useActionState<Attempt, FormData>(
    async (previous, data) => ({
      ...(await add({}, data)),
      count: previous.count + 1,
      typed: Object.fromEntries(data) as Attempt['typed'],
    }),
    { count: 0, typed: {} },
  );

  const field = (name: Name) => ({
    id: name,
    name,
    className: `mt-1 ${a.input}`,
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name] ? `${name}-error` : undefined,
  });
  const box = (name: Name, label: string, input: ReactNode) => (
    <div>
      <label htmlFor={name} className={a.label}>
        {label}
      </label>
      {input}
      {fieldErrors[name] ? (
        <p id={`${name}-error`} className="mt-2xs text-xs text-bad">
          {fieldErrors[name]}
        </p>
      ) : null}
    </div>
  );

  return (
    <form action={action} noValidate>
      {error ? (
        <p role="alert" className={`mb-4 ${alertError}`}>
          {error}
        </p>
      ) : null}
      <div key={count} className="space-y-4">
        {box(
          'company',
          'Company name',
          <input {...field('company')} maxLength={160} defaultValue={typed.company} />,
        )}
        {box('name', "Person's name", <input {...field('name')} maxLength={120} defaultValue={typed.name} />)}
        {box(
          'email',
          'Their work email',
          <input
            {...field('email')}
            type="email"
            maxLength={320}
            autoComplete="off"
            defaultValue={typed.email}
          />,
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {box(
            'stage',
            'Stage',
            <select {...field('stage')} defaultValue={typed.stage ?? ''}>
              <option value="">Choose…</option>
              {LEAD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STAGE_LABELS[s]}
                </option>
              ))}
            </select>,
          )}
          {box(
            'plan',
            'Plan',
            <select {...field('plan')} defaultValue={typed.plan ?? 'design-partner'}>
              {PLAN_CODES.map((p) => (
                <option key={p} value={p}>
                  {PLAN_LABELS[p]}
                </option>
              ))}
            </select>,
          )}
        </div>
      </div>
      <button type="submit" disabled={pending} className={`mt-6 ${a.button}`}>
        {pending ? 'Adding…' : 'Add client and send invite'}
      </button>
    </form>
  );
}
