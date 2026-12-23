import type { ReactNode } from 'react';

/**
 * The admin console's look: Nova's, kept simple (Arnav, 21 Nov 2026: "Nova's look, kept simple"). Same
 * tokens and type as the app, no orb and no motion; the dark admin bar keeps staff aware they are in the
 * console (S3.4.1).
 */
export const a = {
  card: 'panel p-lg',
  input: 'field w-full',
  label: 'block text-sm font-medium text-ink',
  button: 'btn btn-primary',
  buttonQuiet: 'btn btn-sm',
  buttonDanger: 'btn btn-sm border-bad text-bad',
  link: 'link font-medium',
  muted: 'text-muted',
  th: 'border-b border-rule py-xs pr-md text-left text-xs font-medium text-muted',
  td: 'border-b border-rule py-sm pr-md align-top text-sm',
  h1: 'text-2xl',
  h2: 'text-md',
};

const TONES: Record<string, string> = {
  neutral: 'chip',
  blue: 'chip chip-reading',
  green: 'chip chip-ok',
  amber: 'chip chip-warn',
  red: 'chip chip-bad',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`${TONES[tone]} whitespace-nowrap`}>{children}</span>;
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
  succeeded: 'green',
  failed: 'red',
  running: 'blue',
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
