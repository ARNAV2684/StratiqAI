/**
 * The next 24 months as marks (Command Center's runway card, Cash Forecast's blocks): safe, under three months of
 * runway, the month the cash is gone, or after it. It compares saved figures; it works none out (rule 6).
 */
export type Mark = 'safe' | 'tight' | 'first' | 'after';

export function monthMarks(path: { cents: number }[], dangerCents: number | null | undefined): Mark[] {
  const gone = path.findIndex((p) => p.cents <= 0);
  return path.map((p, i) =>
    gone >= 0 && i >= gone
      ? i === gone
        ? 'first'
        : 'after'
      : dangerCents && p.cents < dangerCents
        ? 'tight'
        : 'safe',
  );
}
