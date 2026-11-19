'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import * as RadixTabs from '@radix-ui/react-tabs';
import { Icon } from './icons';
import type { IconName } from './icons';
import { cx } from './cx';

/* ---------------------------------------------------------------- Button */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

/** The class names of a button, for links that should look like one (`<Link className={buttonClass()}>`). */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return cx('sq-button', `sq-button--${variant}`, size === 'sm' && 'sq-button--sm');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** Shows a spinner and blocks clicks. */
  busy?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  busy,
  className,
  children,
  type = 'button',
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonClass(variant, size), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy ? (
        <span className="sq-spinner" aria-hidden="true" />
      ) : icon ? (
        <Icon name={icon} size={16} />
      ) : null}
      {children}
    </button>
  );
}

/* ---------------------------------------------------------------- Form fields */

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}

function FieldShell({ id, label, hint, error, optional, children }: FieldShellProps) {
  return (
    <div className="sq-field" data-invalid={error ? '' : undefined}>
      <label className="sq-field__label" htmlFor={id}>
        {label}
        {optional ? <span className="sq-field__optional"> (optional)</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p className="sq-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="sq-field__error" id={`${id}-error`} role="alert">
          <Icon name="alert" size={14} /> {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  id?: string;
}

export function TextField({ label, hint, error, optional, id, className, ...rest }: TextFieldProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <input
        id={fieldId}
        className={cx('sq-input', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        {...rest}
      />
    </FieldShell>
  );
}

export interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  id?: string;
}

export function TextArea({ label, hint, error, optional, id, className, ...rest }: TextAreaProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <textarea
        id={fieldId}
        className={cx('sq-input sq-input--area', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        {...rest}
      />
    </FieldShell>
  );
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  hint?: string;
  error?: string;
  optional?: boolean;
  id?: string;
}

export function Select({ label, options, hint, error, optional, id, className, ...rest }: SelectProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <select
        id={fieldId}
        className={cx('sq-input sq-input--select', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: string;
}

export function Checkbox({ label, hint, id, className, ...rest }: CheckboxProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className={cx('sq-check', className)}>
      <input id={fieldId} type="checkbox" aria-describedby={hint ? `${fieldId}-hint` : undefined} {...rest} />
      <div>
        <label htmlFor={fieldId}>{label}</label>
        {hint ? (
          <p className="sq-field__hint" id={`${fieldId}-hint`}>
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Toggle (a switch) */

export interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Hide the visible label (it stays for screen readers). */
  hideLabel?: boolean;
  disabled?: boolean;
  hint?: string;
  className?: string;
}

export function Toggle({ label, checked, onChange, hideLabel, disabled, hint, className }: ToggleProps) {
  const id = useId();
  return (
    <div className={cx('sq-toggle', className)}>
      <button
        type="button"
        role="switch"
        id={id}
        className="sq-toggle__track"
        aria-checked={checked}
        aria-label={hideLabel ? label : undefined}
        aria-labelledby={hideLabel ? undefined : `${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="sq-toggle__thumb" aria-hidden="true" />
      </button>
      {hideLabel ? null : (
        <span className="sq-toggle__text">
          <span
            id={`${id}-label`}
            className="sq-toggle__label"
            onClick={() => !disabled && onChange(!checked)}
          >
            {label}
          </span>
          {hint ? (
            <span id={`${id}-hint`} className="sq-field__hint">
              {hint}
            </span>
          ) : null}
        </span>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Slider */

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** The value as text, e.g. "+5.0% a month". Shown beside the label and read by screen readers. */
  valueText: string;
  hint?: string;
  disabled?: boolean;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  valueText,
  hint,
  disabled,
}: SliderProps) {
  const id = useId();
  return (
    <div className="sq-slider">
      <div className="sq-slider__head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="sq-slider__value">
          {valueText}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint ? (
        <p className="sq-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- Tabs */

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  /** Names the tab list for screen readers, e.g. "Settings sections". */
  label: string;
  tabs: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
}

export function Tabs({ label, tabs, value, defaultValue, onChange }: TabsProps) {
  return (
    <RadixTabs.Root
      className="sq-tabs"
      value={value}
      defaultValue={value === undefined ? (defaultValue ?? tabs[0]?.id) : undefined}
      onValueChange={onChange}
    >
      <RadixTabs.List className="sq-tabs__list" aria-label={label}>
        {tabs.map((t) => (
          <RadixTabs.Trigger key={t.id} value={t.id} className="sq-tabs__tab">
            {t.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {tabs.map((t) => (
        <RadixTabs.Content key={t.id} value={t.id} className="sq-tabs__panel">
          {t.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}

/* ---------------------------------------------------------------- Stepper */

export type StepState = 'done' | 'current' | 'upcoming' | 'skipped' | 'error';

export interface StepItem {
  id: string;
  label: string;
  state: StepState;
  href?: string;
}

const stepStateWord: Record<StepState, string> = {
  done: 'Done',
  current: 'Current step',
  upcoming: 'Not started',
  skipped: 'Skipped',
  error: 'Needs attention',
};

export interface StepperProps {
  /** Names the list, e.g. "Onboarding steps". */
  label: string;
  steps: StepItem[];
  orientation?: 'horizontal' | 'vertical';
}

export function Stepper({ label, steps, orientation = 'horizontal' }: StepperProps) {
  return (
    <nav aria-label={label} className="sq-stepper" data-orientation={orientation}>
      <ol>
        {steps.map((step, i) => {
          const inner = (
            <>
              <span className="sq-stepper__dot" aria-hidden="true">
                {step.state === 'done' ? (
                  <Icon name="check" size={14} />
                ) : step.state === 'error' ? (
                  <Icon name="alert" size={14} />
                ) : step.state === 'skipped' ? (
                  <Icon name="skip" size={12} />
                ) : (
                  i + 1
                )}
              </span>
              <span className="sq-stepper__label">{step.label}</span>
              <span className="sq-stepper__state">
                {step.state === 'skipped' || step.state === 'error' ? (
                  stepStateWord[step.state]
                ) : (
                  <span className="sq-sr-only">{stepStateWord[step.state]}</span>
                )}
              </span>
            </>
          );
          return (
            <li
              key={step.id}
              className="sq-stepper__step"
              data-state={step.state}
              aria-current={step.state === 'current' ? 'step' : undefined}
            >
              {step.href ? (
                <a href={step.href} className="sq-stepper__link">
                  {inner}
                </a>
              ) : (
                <span className="sq-stepper__link">{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ---------------------------------------------------------------- Date range picker */

export interface DateRangePreset {
  id: string;
  label: string;
}

/** The presets founders know. Complete calendar months only; the app turns an id into dates. */
export const DEFAULT_DATE_PRESETS: readonly DateRangePreset[] = [
  { id: '3m', label: 'Last 3 months' },
  { id: '6m', label: 'Last 6 months' },
  { id: '12m', label: 'Last 12 months' },
  { id: 'ytd', label: 'Year to date' },
  { id: 'all', label: 'All time' },
];

export interface DateRangeValue {
  preset: string;
  compare: boolean;
}

export interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  presets?: readonly DateRangePreset[];
  className?: string;
}

export function DateRangePicker({
  value,
  onChange,
  presets = DEFAULT_DATE_PRESETS,
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const groupName = useId();
  const current = presets.find((p) => p.id === value.preset) ?? presets[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={cx('sq-daterange', className)} ref={rootRef}>
      <div className="sq-daterange__anchor">
        <button
          ref={buttonRef}
          type="button"
          className="sq-button sq-button--secondary sq-button--sm"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name="calendar" size={16} />
          <span className="sq-sr-only">Date range: </span>
          {current?.label}
          <Icon name="chevronDown" size={14} />
        </button>
        {open ? (
          <div className="sq-popover" role="dialog" aria-label="Choose a date range">
            <fieldset className="sq-daterange__list">
              <legend className="sq-sr-only">Date range</legend>
              {presets.map((p) => (
                <label key={p.id} className="sq-daterange__option">
                  <input
                    type="radio"
                    name={groupName}
                    value={p.id}
                    checked={p.id === value.preset}
                    autoFocus={p.id === value.preset}
                    onChange={() => onChange({ ...value, preset: p.id })}
                    onClick={(e) => {
                      // A pointer click picks and closes. Arrow keys also fire "click" (detail 0)
                      // and must leave the list open so every preset stays reachable.
                      if (e.detail > 0) {
                        setOpen(false);
                        buttonRef.current?.focus();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setOpen(false);
                        buttonRef.current?.focus();
                      }
                    }}
                  />
                  {p.label}
                </label>
              ))}
            </fieldset>
            <p className="sq-field__hint">Complete calendar months only.</p>
          </div>
        ) : null}
      </div>
      <Toggle
        label="Compare to previous period"
        checked={value.compare}
        onChange={(compare) => onChange({ ...value, compare })}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- Connect button */

export type ConnectProvider = 'quickbooks' | 'stripe';
export type ConnectStatus = 'idle' | 'connecting' | 'connected' | 'error';

const providerName: Record<ConnectProvider, string> = { quickbooks: 'QuickBooks', stripe: 'Stripe' };

export interface ConnectButtonProps {
  provider: ConnectProvider;
  status?: ConnectStatus;
  onConnect?: () => void;
  className?: string;
}

/**
 * A neutral connect button. It uses no Intuit or Stripe logo, colour or font.
 *
 * TODO(S7, Intuit brand rules): the QuickBooks variant must be replaced by Intuit's official
 * "Connect to QuickBooks" button before real clients see it. That is the one place where a
 * partner's own artwork is required; see docs/design/keep-vs-renovate.md.
 */
export function ConnectButton({ provider, status = 'idle', onConnect, className }: ConnectButtonProps) {
  const name = providerName[provider];
  if (status === 'connected') {
    return (
      <span className={cx('sq-connect sq-connect--connected', className)} role="status">
        <Icon name="check" size={16} /> {name} connected
      </span>
    );
  }
  return (
    <button
      type="button"
      className={cx('sq-connect', status === 'error' && 'sq-connect--error', className)}
      onClick={onConnect}
      disabled={status === 'connecting'}
      aria-busy={status === 'connecting' || undefined}
    >
      {status === 'connecting' ? (
        <span className="sq-spinner" aria-hidden="true" />
      ) : (
        <Icon name="plug" size={18} />
      )}
      <span>
        {status === 'connecting'
          ? `Connecting to ${name}…`
          : status === 'error'
            ? `Try connecting ${name} again`
            : `Connect ${name}`}
      </span>
    </button>
  );
}
