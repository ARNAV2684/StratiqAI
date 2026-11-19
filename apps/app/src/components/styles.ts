/**
 * Plain Tailwind class strings that read the design tokens (`var(--sq-…)`). They stand in until
 * the design system's components (`packages/ui`, S2) replace them: swap a string for a component
 * and nothing else changes.
 */
export const input =
  'w-full rounded-[var(--sq-radius)] border border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--sq-color-accent)] focus:ring-2 focus:ring-[var(--sq-color-accent)]/20';
export const label = 'block text-sm font-medium';
export const hint = 'mt-1 text-xs text-[var(--sq-color-text-muted)]';
export const buttonPrimary =
  'inline-flex items-center justify-center rounded-[var(--sq-radius)] bg-[var(--sq-color-accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60';
export const buttonSecondary =
  'inline-flex items-center justify-center rounded-[var(--sq-radius)] border border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] px-4 py-2 text-sm font-medium hover:bg-[var(--sq-color-bg)] disabled:opacity-60';
export const buttonQuiet = 'text-sm underline underline-offset-2 hover:opacity-80 disabled:opacity-60';
export const card =
  'rounded-[var(--sq-radius)] border border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] p-6';
export const muted = 'text-[var(--sq-color-text-muted)]';
export const alertError =
  'rounded-[var(--sq-radius)] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800';
export const alertNotice =
  'rounded-[var(--sq-radius)] border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900';
export const alertInfo =
  'rounded-[var(--sq-radius)] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900';
export const link = 'underline underline-offset-2 hover:opacity-80';
export const th =
  'py-2 pr-4 text-left text-xs font-medium uppercase tracking-wide text-[var(--sq-color-text-muted)]';
export const td = 'py-2 pr-4 align-top text-sm';
