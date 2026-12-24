'use client';
/**
 * "Plan & card", a design for Arnav to direct (24 Dec 2026). A picture of the step, not a form: the card boxes
 * hold a sample card and can't be typed in, there is nothing to submit, and nothing is sent, saved or logged.
 * In the real step the boxes are Stripe's own, inside Stripe's frame, so a card number never reaches us.
 */
import { useState } from 'react';
import Link from 'next/link';
import { StatusChip } from '@stratiq/ui/nova';
import { Check, ShieldCheck, clsx } from '@stratiq/ui/nova/kit';
import { EVERY_PLAN_INCLUDES, PLACEHOLDER_PLANS } from './placeholder-plans';

const price = (dollars: number) => `$${dollars.toLocaleString('en-US')}`;

const SAMPLE_CARD = [
  { id: 'card-name', label: 'Name on the card', value: 'Sam Sample', wide: true },
  { id: 'card-number', label: 'Card number', value: '4242 4242 4242 4242', wide: true },
  { id: 'card-expiry', label: 'Expiry', value: '12 / 34', wide: false },
  { id: 'card-code', label: 'Security code', value: '123', wide: false },
  { id: 'card-country', label: 'Billing country', value: 'United States', wide: false },
  { id: 'card-zip', label: 'ZIP code', value: '94105', wide: false },
] as const;

export function PlanAndCard({
  company,
  next,
  canSkip,
  declined = false,
}: {
  company: string;
  next: string;
  /** "Add a card later" is offered. */
  canSkip: boolean;
  declined?: boolean;
}) {
  const [chosenId, setChosenId] = useState(PLACEHOLDER_PLANS[0].id);
  const chosen = PLACEHOLDER_PLANS.find((p) => p.id === chosenId) ?? PLACEHOLDER_PLANS[0];

  return (
    <div className="space-y-lg">
      <fieldset>
        <legend className="sr-only">Choose a plan</legend>
        <div className="mb-sm flex flex-wrap items-center justify-between gap-xs">
          <p className="text-md text-ink-2">This is what {company} pays for StratiqAI.</p>
          <StatusChip tone="warn">Placeholder prices, not real ones</StatusChip>
        </div>
        <div className="grid gap-sm sm:grid-cols-3">
          {PLACEHOLDER_PLANS.map((plan) => {
            const on = plan.id === chosen.id;
            return (
              <label
                key={plan.id}
                className={clsx(
                  'relative flex cursor-pointer flex-col gap-2xs rounded-card border p-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                  on ? 'border-accent bg-accent-soft' : 'border-rule hover:border-rule-2',
                )}
              >
                <input
                  type="radio"
                  name="plan"
                  value={plan.id}
                  checked={on}
                  onChange={() => setChosenId(plan.id)}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-xs text-sm font-medium text-ink">
                  {plan.name}
                  <span
                    aria-hidden="true"
                    className={clsx(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-pill border',
                      on ? 'border-accent bg-accent text-white' : 'border-rule-2',
                    )}
                  >
                    {on && <Check size={12} />}
                  </span>
                </span>
                <span>
                  <span className="num text-2xl text-ink">{price(plan.pricePerMonth)}</span>{' '}
                  <span className="text-sm text-muted">a month</span>
                </span>
                <span className="text-sm text-ink-2">{plan.forWhom}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <h2 className="mb-2xs text-sm font-medium text-ink">Every plan includes</h2>
        <ul className="grid gap-2xs text-sm text-ink-2 sm:grid-cols-2">
          {EVERY_PLAN_INCLUDES.map((line) => (
            <li key={line} className="flex items-center gap-xs">
              <Check size={14} aria-hidden="true" className="shrink-0 text-ok" /> {line}
            </li>
          ))}
        </ul>
      </div>

      <section className="border-t border-rule pt-lg" aria-labelledby="card-heading">
        <div className="mb-md flex flex-wrap items-center justify-between gap-xs">
          <h2 id="card-heading" className="text-xl text-ink">
            Your business card details
          </h2>
          <StatusChip tone="warn">Practice: a sample card, nothing is sent</StatusChip>
        </div>
        {declined && (
          <p role="alert" className="note bad mb-md">
            Your card was declined. Nothing was charged. Try another card
            {canSkip ? ', or add one later' : ''}.
          </p>
        )}
        <div className="grid grid-cols-2 gap-md">
          {SAMPLE_CARD.map(({ id, label, value, wide }) => (
            <div key={id} className={wide ? 'col-span-2' : undefined}>
              <label htmlFor={id} className="mb-2xs block text-sm font-medium text-ink">
                {label}
              </label>
              <input id={id} className="field w-full" value={value} readOnly autoComplete="off" />
            </div>
          ))}
        </div>
        <p className="mt-md flex items-start gap-xs text-sm text-ink">
          <ShieldCheck size={16} aria-hidden="true" className="mt-[2px] shrink-0 text-ok" />
          <span>
            Your card goes straight to Stripe, who handles our payments. We never see the number. This is
            separate from connecting your own Stripe.
          </span>
        </p>
      </section>

      <div className="border-t border-rule pt-lg">
        <p
          className="mb-md flex flex-wrap items-baseline justify-between gap-xs text-md text-ink"
          aria-live="polite"
        >
          <span>{chosen.name} plan</span>
          <span>
            <span className="num">{price(chosen.pricePerMonth)}</span> a month
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-sm">
          <Link href={next} className="btn btn-primary">
            Save card and continue
          </Link>
          {canSkip && (
            <Link href={next} className="btn btn-quiet">
              Add a card later
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
