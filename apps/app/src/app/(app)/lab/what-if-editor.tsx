'use client';
/**
 * S10.3.2, S10.6.5 · The Custom editor: hires (how many people, monthly cost each, start month; up to 5 lines),
 * revenue and expense growth, and the two caps. Its limits are Arnav's (2 Dec 2026: "Keep these limits"):
 * growth −50% to +50% a month, each cap 0% to 50%, up to 5 hire lines of 1–50 people at $0–$100,000 a month
 * each. The server checks them again (`checkWhatIf`). An input left alone follows Base, or the standard cap.
 *
 * The redesign, step 5 (8 Dec 2026): one card, "Your what-if", with the caps folded away.
 *
 * Only units change here (a percent to ppm, dollars to cents); no figure is worked out (rule 6).
 */
import { useId } from 'react';
import { Figures, monthLong, ppm } from '@stratiq/ui/nova';
import { Plus, X, clsx } from '@stratiq/ui/nova/kit';
import { LIMITS, type FieldProblems } from '@/lib/what-if/field-problems';
import { usedWords, wasCapped, type RateUsed } from '@/lib/forecast/rate-used';
import type { WhatIfView } from '@/lib/what-if/trial';
import type { WhatIfInput } from './use-trial';

/** The standard caps (rules.md section 11; OQ9), shown when a cap is left alone. */
const STANDARD_CAP_PPM = { first: 200_000, second: 100_000 } as const;

const toPpm = (percent: number) => Math.round(percent * 10_000);
const toPercent = (value: number) => value / 10_000;
const signed = (value: number) => `${value > 0 ? '+' : ''}${ppm(value)}`;

export function WhatIfEditor({
  value,
  onChange,
  problems,
  months,
  baseRevenuePpm,
  baseCostPpm,
  rates,
}: {
  value: WhatIfInput;
  onChange: (next: WhatIfInput) => void;
  /** What's wrong with each field, shown under it. */
  problems: FieldProblems;
  /** The forecast's months, for the start month. */
  months: string[];
  baseRevenuePpm: number | null;
  baseCostPpm: number | null;
  /** The growth the engine used for this what-if; absent while it is being worked out. */
  rates: WhatIfView['rates'] | undefined;
}) {
  const set = (patch: Partial<WhatIfInput>) => onChange({ ...value, ...patch });
  const setHire = (i: number, patch: Partial<WhatIfInput['hires'][number]>) =>
    set({ hires: value.hires.map((h, j) => (j === i ? { ...h, ...patch } : h)) });
  const changed =
    value.hires.length > 0 ||
    [value.revenueGrowthPpm, value.costGrowthPpm, value.capFirstYearPpm, value.capSecondYearPpm].some(
      (v) => v !== null,
    );

  return (
    <section className="panel card" aria-labelledby="lab-edit-heading">
      <h2 id="lab-edit-heading">Your what-if</h2>
      <div data-nova="lab-hire" className="lever">
        <div className="flex flex-wrap items-center justify-between gap-xs">
          <h3>Hire people</h3>
          {value.hires.length < LIMITS.hireLines && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                set({
                  hires: [
                    ...value.hires,
                    { people: 1, monthlyCostCents: 1_000_000, startMonth: months[4] ?? months[0] ?? '' },
                  ],
                })
              }
            >
              <Plus size={14} aria-hidden="true" />{' '}
              {value.hires.length === 0 ? 'Add a hire' : 'Add another hire'}
            </button>
          )}
        </div>
        {value.hires.length === 0 && <p className="text-sm text-muted">No hires in this what-if.</p>}
        {value.hires.map((h, i) => (
          <HireLine
            key={i}
            index={i}
            many={value.hires.length > 1}
            hire={h}
            months={months}
            problems={{
              people: problems[`hires.${i}.people`],
              cost: problems[`hires.${i}.monthlyCostCents`],
              start: problems[`hires.${i}.startMonth`],
            }}
            onChange={(patch) => setHire(i, patch)}
            onRemove={() => set({ hires: value.hires.filter((_, j) => j !== i) })}
          />
        ))}
      </div>

      <div data-nova="lab-growth" className="lever">
        <h3>Growth</h3>
        <RateSlider
          label="Revenue growth, a month"
          value={value.revenueGrowthPpm}
          base={baseRevenuePpm}
          used={rates?.revenue}
          problem={problems.revenueGrowthPpm}
          onChange={(v) => set({ revenueGrowthPpm: v })}
        />
        <RateSlider
          label="Expense growth, a month"
          value={value.costGrowthPpm}
          base={baseCostPpm}
          used={rates?.cost}
          problem={problems.costGrowthPpm}
          onChange={(v) => set({ costGrowthPpm: v })}
        />
      </div>

      <details
        data-nova="lab-caps"
        className="lever"
        open={value.capFirstYearPpm !== null || value.capSecondYearPpm !== null || undefined}
      >
        <summary>Growth caps</summary>
        <p className="text-sm text-muted">
          The most growth the forecast lets any one month have, up or down.
        </p>
        <CapSlider
          label="First year (months 1–12)"
          value={value.capFirstYearPpm}
          standard={STANDARD_CAP_PPM.first}
          problem={problems.capFirstYearPpm}
          onChange={(v) => set({ capFirstYearPpm: v })}
        />
        <CapSlider
          label="Second year (months 13–24)"
          value={value.capSecondYearPpm}
          standard={STANDARD_CAP_PPM.second}
          problem={problems.capSecondYearPpm}
          onChange={(v) => set({ capSecondYearPpm: v })}
        />
      </details>

      {changed && (
        <button
          type="button"
          className="btn mt-sm w-full"
          onClick={() =>
            onChange({
              revenueGrowthPpm: null,
              costGrowthPpm: null,
              capFirstYearPpm: null,
              capSecondYearPpm: null,
              hires: [],
            })
          }
        >
          Start again from Base
        </button>
      )}
    </section>
  );
}

/** What marks a field as wrong and ties it to its message below. */
const marked = (id: string, problem: string | undefined) =>
  problem ? { 'aria-invalid': true, 'aria-describedby': `${id}-problem` } : {};

/** The message under a field. The live region is always on the page, so a screen reader reads the message out. */
function Problem({ id, text }: { id: string; text: string | undefined }) {
  return (
    <span role="alert">
      {text && (
        <span id={`${id}-problem`} className="mt-2xs block text-xs text-bad">
          <Figures text={text} />
        </span>
      )}
    </span>
  );
}

function HireLine({
  index,
  many,
  hire,
  months,
  problems,
  onChange,
  onRemove,
}: {
  index: number;
  many: boolean;
  hire: WhatIfInput['hires'][number];
  months: string[];
  problems: { people?: string; cost?: string; start?: string };
  onChange: (patch: Partial<WhatIfInput['hires'][number]>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const which = many ? `, hire ${index + 1}` : '';
  return (
    <fieldset className={clsx('space-y-sm', index > 0 && 'border-t border-rule pt-md')}>
      <legend className="sr-only">
        Hire <span className="num">{index + 1}</span>
      </legend>
      <div className="grid grid-cols-2 gap-sm">
        <div>
          <label className="block" htmlFor={`${id}-people`}>
            <span className="label mb-xs block">How many people</span>
            <input
              id={`${id}-people`}
              aria-label={`How many people${which}`}
              {...marked(`${id}-people`, problems.people)}
              className="field num w-full"
              type="number"
              inputMode="numeric"
              min={LIMITS.people.min}
              max={LIMITS.people.max}
              step={1}
              value={Number.isFinite(hire.people) ? hire.people : ''}
              onChange={(e) =>
                onChange({ people: e.target.value === '' ? Number.NaN : Number(e.target.value) })
              }
            />
          </label>
          <Problem id={`${id}-people`} text={problems.people} />
        </div>
        <div>
          <label className="block" htmlFor={`${id}-cost`}>
            <span className="label mb-xs block">Monthly cost each ($)</span>
            <input
              id={`${id}-cost`}
              aria-label={`Monthly cost each, in dollars${which}`}
              {...marked(`${id}-cost`, problems.cost)}
              className="field num w-full"
              type="number"
              inputMode="numeric"
              min={LIMITS.costDollars.min}
              max={LIMITS.costDollars.max}
              step={LIMITS.costDollars.step}
              value={Number.isFinite(hire.monthlyCostCents) ? hire.monthlyCostCents / 100 : ''}
              onChange={(e) =>
                onChange({
                  monthlyCostCents:
                    e.target.value === '' ? Number.NaN : Math.round(Number(e.target.value) * 100),
                })
              }
            />
          </label>
          <Problem id={`${id}-cost`} text={problems.cost} />
        </div>
      </div>
      <div className="flex items-end gap-sm">
        <label className="block min-w-0 flex-1" htmlFor={`${id}-start`}>
          <span className="label mb-xs block">Start month</span>
          <select
            id={`${id}-start`}
            aria-label={`Start month${which}`}
            {...marked(`${id}-start`, problems.start)}
            className="field w-full"
            value={hire.startMonth}
            onChange={(e) => onChange({ startMonth: e.target.value })}
          >
            {/* A version saved months ago can start in a month that has passed: show it, or the list would show
                its first month as if it were chosen. */}
            {hire.startMonth && !months.includes(hire.startMonth) && (
              <option value={hire.startMonth}>{monthLong(hire.startMonth)}</option>
            )}
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLong(m)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" aria-label={`Remove hire ${index + 1}`} onClick={onRemove}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <Problem id={`${id}-start`} text={problems.start} />
    </fieldset>
  );
}

function RateSlider({
  label,
  value,
  base,
  used,
  problem,
  onChange,
}: {
  label: string;
  value: number | null;
  base: number | null;
  used: RateUsed | undefined;
  problem: string | undefined;
  onChange: (ppm: number | null) => void;
}) {
  const id = useId();
  const shown = value ?? base ?? 0;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-xs">
        <label htmlFor={id} className="label">
          {label}
        </label>
        <span className="num text-lg font-semibold text-ink">{signed(shown)}</span>
      </div>
      <input
        id={id}
        {...marked(id, problem)}
        className="mt-xs w-full accent-[var(--color-accent)]"
        type="range"
        min={LIMITS.growthPercent.min}
        max={LIMITS.growthPercent.max}
        step={LIMITS.growthPercent.step}
        value={toPercent(shown)}
        aria-valuetext={`${signed(shown)} a month`}
        onChange={(e) => onChange(toPpm(Number(e.target.value)))}
      />
      <Problem id={id} text={problem} />
      {used && wasCapped(used) && (
        <p className="mt-2xs text-xs text-ink-2">
          <Figures text={`The forecast uses ${usedWords(used, 1, { signed: true })}.`} />
        </p>
      )}
      <div className="mt-2xs flex flex-wrap items-center justify-between gap-xs text-xs text-muted">
        <span>
          {value === null ? (
            <>
              Follows Base{base === null ? '' : ' ('}
              {base !== null && <span className="num">{signed(base)}</span>}
              {base === null ? '' : ')'}
            </>
          ) : (
            <>
              Base is <span className="num">{base === null ? '—' : signed(base)}</span>
            </>
          )}
        </span>
        {value !== null && (
          <button type="button" className="underline" onClick={() => onChange(null)}>
            Back to Base
          </button>
        )}
      </div>
    </div>
  );
}

function CapSlider({
  label,
  value,
  standard,
  problem,
  onChange,
}: {
  label: string;
  value: number | null;
  standard: number;
  problem: string | undefined;
  onChange: (ppm: number | null) => void;
}) {
  const id = useId();
  const shown = value ?? standard;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-xs">
        <label htmlFor={id} className="label">
          <Figures text={label} />
        </label>
        <span className="num text-lg font-semibold text-ink">{ppm(shown, 0)}</span>
      </div>
      <input
        id={id}
        {...marked(id, problem)}
        className="mt-xs w-full accent-[var(--color-accent)]"
        type="range"
        min={LIMITS.capPercent.min}
        max={LIMITS.capPercent.max}
        step={LIMITS.capPercent.step}
        value={toPercent(shown)}
        aria-valuetext={ppm(shown, 0)}
        onChange={(e) => onChange(toPpm(Number(e.target.value)))}
      />
      <Problem id={id} text={problem} />
      <div className="mt-2xs flex flex-wrap items-center justify-between gap-xs text-xs text-muted">
        <span>
          {value === null ? 'Standard' : 'Standard is'} <span className="num">{ppm(standard, 0)}</span>
        </span>
        {value !== null && (
          <button type="button" className="underline" onClick={() => onChange(null)}>
            Back to standard
          </button>
        )}
      </div>
    </div>
  );
}
