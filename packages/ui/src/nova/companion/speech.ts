/**
 * Nova's chat answers, made ready to say aloud (polish, 5 Dec 2026; Arnav: "First 2 sentences + play
 * (Recommended)", then "Go"). Only the wording changes: money and percentages are said in words, and the
 * answer's own checked numbers are kept as they are. Nothing is calculated here.
 */

/** The longest line the voice route takes (`/api/nova/voice`). */
export const SPOKEN_MAX = 600;

const DIGITS = String.raw`\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?`;
const SCALE: Record<string, string> = { k: 'thousand', m: 'million', b: 'billion' };

/** Money, percentages and markdown, put the way a person says them. */
export function forSpeech(text: string): string {
  return (
    text
      // Markdown a person never reads aloud: emphasis, headings, bullets, links.
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`~#>]/g, '')
      .replace(/^\s*[-•]\s+/gm, '')
      // −$1.37M, -$736K, $736,461.49 → "minus 1.37 million dollars", "736 thousand dollars", …
      .replace(
        new RegExp(String.raw`([−-])?\$(${DIGITS})(?:\s?([KkMmBb])\b)?`, 'g'),
        (_, minus: string | undefined, n: string, scale: string | undefined) =>
          `${minus ? 'minus ' : ''}${n}${scale ? ` ${SCALE[scale.toLowerCase()]}` : ''} dollars`,
      )
      // 17.3% → "17.3 percent"; −1.3% → "minus 1.3 percent".
      .replace(
        new RegExp(String.raw`(^|[\s(])[−-](${DIGITS})\s?%`, 'g'),
        (_, lead: string, n: string) => `${lead}minus ${n} percent`,
      )
      .replace(new RegExp(String.raw`(${DIGITS})\s?%`, 'g'), '$1 percent')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * The answer's sentences, in order. A full stop inside a number (9.79) or after a short abbreviation (e.g.)
 * doesn't end a sentence; a line break always does. A list's "1." or "-" is dropped, and a list line without
 * its own full stop gets one, so the voice pauses between items.
 */
export function sentences(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .map((line) => (/[.!?:;…]["”’)*_]*$/.test(line) ? line : `${line}.`))
    .flatMap((line) => line.replace(/\s+/g, ' ').split(/(?<=[.!?]["”’)*_]*)\s+(?=["“(*_]*[A-Z0-9$])/))
    .map((s) => s.trim())
    .filter(Boolean)
    .reduce<string[]>((out, s) => {
      // "e.g. Base" or "vs. Best" split too eagerly: join it back to the sentence before.
      const last = out[out.length - 1];
      if (last && /\b(e\.g|i\.e|vs|approx|etc)\.$/i.test(last)) out[out.length - 1] = `${last} ${s}`;
      else out.push(s);
      return out;
    }, []);
}

/** Up to `max` characters ending on a whole word, with "…" when cut. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).trimEnd()}…`;
}

/** What Nova says when an answer arrives: its first two sentences, said in words, one line. */
export function spokenSummary(text: string, count = 2): string {
  const said = sentences(text).map(forSpeech).filter(Boolean);
  let out = '';
  for (const s of said.slice(0, count)) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > SPOKEN_MAX) break;
    out = next;
  }
  return out || clip(said[0] ?? '', SPOKEN_MAX);
}

/** The whole answer, said in words, in lines short enough for the voice route (the play button). */
export function spokenParts(text: string): string[] {
  const parts: string[] = [];
  for (const s of sentences(text).map(forSpeech).filter(Boolean)) {
    const last = parts[parts.length - 1];
    if (last && last.length + 1 + s.length <= SPOKEN_MAX) parts[parts.length - 1] = `${last} ${s}`;
    else parts.push(clip(s, SPOKEN_MAX));
  }
  return parts;
}
