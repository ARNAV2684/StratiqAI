import type { ReactNode } from 'react';

/** The admin console's own look: slate and amber, never the client app's colours (S3.4.1). */
export const a = {
  card: 'rounded-lg border border-slate-300 bg-white p-5',
  input:
    'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10',
  label: 'block text-sm font-medium text-slate-800',
  button:
    'inline-flex items-center justify-center rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60',
  buttonQuiet:
    'inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-60',
  buttonDanger:
    'inline-flex items-center justify-center rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-50 disabled:opacity-60',
  link: 'font-medium text-slate-900 underline underline-offset-2 hover:text-slate-600',
  muted: 'text-slate-600',
  th: 'border-b border-slate-300 py-2 pr-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-600',
  td: 'border-b border-slate-200 py-2.5 pr-4 align-top text-sm',
  h1: 'text-2xl font-semibold',
  h2: 'text-base font-semibold',
};

const TONES: Record<string, string> = {
  neutral: 'bg-slate-200 text-slate-800',
  blue: 'bg-blue-100 text-blue-900',
  green: 'bg-emerald-100 text-emerald-900',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-900',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}>
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  new: 'blue',
  contacted: 'amber',
  'closed-won': 'green',
  lost: 'neutral',
  pending: 'amber',
  'not-sent': 'red',
  accepted: 'green',
  cancelled: 'neutral',
  expired: 'red',
  invited: 'amber',
  onboarding: 'blue',
  active: 'green',
  paused: 'neutral',
  closed: 'neutral',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{label ?? status}</Badge>;
}

/** Dates in the console are shown one way, in UTC, so two staff members never read them differently. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(value));
}
