/**
 * S12.3.5 · Is a memory still fresh? (ADR-0095's "when it goes out of date", docs/ai/memory-model.md.)
 *
 * - A **plan** whose dates have all passed is `outdated`: "raise in March", read in May. Its dates are the ones
 *   the founder stated, and the months, quarters and years written in its words. A date written without a year
 *   ("in March", "Q1") is the first one on or after the day the plan was said.
 * - **Background** (`context`) not confirmed or edited for 12 months `may_be_out_of_date`.
 * - Decisions and chat summaries are history; assumptions are versioned (a newer one replaces the older);
 *   preferences hold until replaced. None of them goes out of date by the calendar.
 *
 * Arnav, 4 Dec 2026: an outdated plan is "Say it's outdated, ask (Recommended)", "Once per chat (Recommended)".
 * Nothing here decides what is said: it only labels. The label goes to Nova with the memory, so it is never used
 * quietly, and the one question is built in `context.ts`.
 */

export type MemoryFreshness = 'current' | 'outdated' | 'may_be_out_of_date';

/** What freshness reads of a memory (a structural slice of `@stratiq/db/memories`' `Memory`). */
export interface FreshnessInput {
  kind: string;
  body: string | null;
  stated: { dates?: { on: string }[] } | null;
  createdAt: string;
  confirmedAt: string | null;
  editedAt: string | null;
}

/** Background not confirmed or edited for this many days may be out of date (ADR-0095: 12 months). */
export const CONTEXT_STALE_DAYS = 365;

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};
const MONTH_WORD = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|');

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** The last day of a month (1–12) as yyyy-mm-dd. */
const monthEnd = (year: number, month: number) => iso(new Date(Date.UTC(year, month, 0)));
const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

/**
 * The last day of each period a plan's words name, as yyyy-mm-dd: "March 2027" → 2027-03-31, "Q1" → the end of
 * the first quarter on or after `said`, "by 2028" → 2028-12-31, "15 June" → that day. Only what is written.
 */
export function datesIn(text: string, said: Date): string[] {
  const out: string[] = [];
  const saidDay = iso(said);
  const saidYear = said.getUTCFullYear();
  /** A period with no year written: the first one ending on or after the day it was said. */
  const upcoming = (end: (year: number) => string) =>
    end(saidYear) >= saidDay ? end(saidYear) : end(saidYear + 1);
  const taken = new Array<boolean>(text.length).fill(false);
  const take = (m: RegExpExecArray) => {
    for (let i = m.index; i < m.index + m[0].length; i++) if (taken[i]) return false;
    for (let i = m.index; i < m.index + m[0].length; i++) taken[i] = true;
    return true;
  };
  const rules: [RegExp, (m: RegExpExecArray) => string | null][] = [
    [/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => `${m[1]}-${m[2]}-${m[3]}`],
    [
      /\bq([1-4])(?:\s*(?:of\s+)?(\d{4}|'\d{2}))?\b/gi,
      (m) => {
        const q = Number(m[1]);
        const end = (y: number) => monthEnd(y, q * 3);
        return m[2] ? end(fullYear(m[2].replace("'", ''))) : upcoming(end);
      },
    ],
    [
      new RegExp(
        `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_WORD})\\b\\.?(?:,?\\s+(\\d{4}))?`,
        'gi',
      ),
      (m) => {
        const month = MONTHS[(m[2] as string).toLowerCase()]!;
        const day = Number(m[1]);
        const on = (y: number) => iso(new Date(Date.UTC(y, month - 1, day)));
        return m[3] ? on(Number(m[3])) : upcoming(on);
      },
    ],
    [
      new RegExp(
        `\\b(${MONTH_WORD})\\b\\.?(?:\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b)?(?:,?\\s+(?:of\\s+)?(\\d{4}|'\\d{2}))?`,
        'gi',
      ),
      (m) => {
        const word = (m[1] as string).toLowerCase();
        // "may" is a month only when a day or a year is written with it ("we may hire" is not a date).
        if (word === 'may' && !m[2] && !m[3]) return null;
        const month = MONTHS[word]!;
        const on = (y: number) =>
          m[2] ? iso(new Date(Date.UTC(y, month - 1, Number(m[2])))) : monthEnd(y, month);
        return m[3] ? on(fullYear(m[3].replace("'", ''))) : upcoming(on);
      },
    ],
    [/\b(?:in|by|during|before|end of|until)\s+(20\d{2})\b/gi, (m) => `${m[1]}-12-31`],
  ];
  for (const [re, read] of rules) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const on = read(m);
      if (on && take(m)) out.push(on);
    }
  }
  return out;
}

/** The dates a plan is about: the ones the founder stated, and the ones its words name. */
export function planDates(m: FreshnessInput): string[] {
  const stated = (m.stated?.dates ?? []).map((d) => d.on);
  const said = new Date(m.createdAt);
  const written = m.body && !Number.isNaN(said.getTime()) ? datesIn(m.body, said) : [];
  return [...stated, ...written];
}

/** How fresh a kept memory is on `now`'s day. */
export function freshnessOf(m: FreshnessInput, now: Date): MemoryFreshness {
  const today = iso(now);
  if (m.kind === 'plan') {
    const dates = planDates(m);
    return dates.length > 0 && dates.every((on) => on < today) ? 'outdated' : 'current';
  }
  if (m.kind === 'context') {
    const last = new Date(m.editedAt ?? m.confirmedAt ?? m.createdAt).getTime();
    if (Number.isFinite(last) && now.getTime() - last > CONTEXT_STALE_DAYS * 86_400_000)
      return 'may_be_out_of_date';
  }
  return 'current';
}
