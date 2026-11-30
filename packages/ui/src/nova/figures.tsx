/**
 * A sentence with figures in it, each figure marked as a number (S9.1.4, "Hide numbers"). The run's
 * sentences arrive as plain text ("MRR is down from $20,800 to $17,200"); this wraps every figure in
 * `.num`, so "Hide numbers" blurs the figures and leaves the words readable. Dates ("19 Nov 2026",
 * "July 2027") and the plan's own names ("S7", "V1") are not figures and stay as they are.
 *
 * It only marks what is already written; it never changes or works out a number (rule 6).
 */
import { Fragment } from 'react';

/** A figure: not inside a word ("S7"), and a comma after it stays outside ("$6,000,"). */
const FIGURE = /(?<![\w.])[−+-]?[$€£]?\d(?:[\d,]*\d)?(?:\.\d+)?(?:[KMB]\b|%)?/g;
const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*';
/** What stays readable: dates ("19 Nov 2026", "7 and 16 May", "July 2027") and years on their own. */
const READABLE = new RegExp(
  String.raw`\b\d{1,2}(?: and \d{1,2})? ${MONTH}(?: \d{4})?|\b${MONTH} \d{4}|\b(?:19|20)\d{2}\b`,
  'g',
);

export function Figures({ text }: { text: string }) {
  const readable = [...text.matchAll(READABLE)].map((m) => [m.index, m.index + m[0].length] as const);
  const parts: (string | { figure: string })[] = [];
  let at = 0;
  for (const m of text.matchAll(FIGURE)) {
    if (readable.some(([from, to]) => m.index >= from && m.index < to)) continue;
    parts.push(text.slice(at, m.index), { figure: m[0] });
    at = m.index + m[0].length;
  }
  parts.push(text.slice(at));
  return (
    <>
      {parts.map((p, i) =>
        typeof p === 'string' ? (
          <Fragment key={i}>{p}</Fragment>
        ) : (
          <span key={i} className="num">
            {p.figure}
          </span>
        ),
      )}
    </>
  );
}
