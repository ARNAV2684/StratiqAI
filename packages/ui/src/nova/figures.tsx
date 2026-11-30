/**
 * A sentence with figures in it, each figure marked as a number (S9.1.4, "Hide numbers"). The run's
 * sentences arrive as plain text ("MRR is down from $20,800 to $17,200"); this wraps every figure in
 * `.num`, so "Hide numbers" blurs the figures and leaves the words readable. A year on its own
 * ("July 2027") is a date, not a figure, and stays as it is.
 *
 * It only marks what is already written; it never changes or works out a number (rule 6).
 */
import { Fragment } from 'react';

const FIGURE = /[−+-]?[$€£]?\d[\d,]*(?:\.\d+)?(?:[KMB]\b|%)?/g;
const YEAR = /^(?:19|20)\d{2}$/;

export function Figures({ text }: { text: string }) {
  const parts: (string | { figure: string })[] = [];
  let at = 0;
  for (const m of text.matchAll(FIGURE)) {
    if (YEAR.test(m[0])) continue;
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
