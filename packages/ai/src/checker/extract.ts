import type { NumberKind } from './contract';

/**
 * Pulling every number out of a piece of text (S11.3.1).
 *
 * Each number is read into a base unit with the precision it was written at:
 *   "$17.2K"  → money, 1,720,000 cents, written to the nearest 10,000 cents
 *   "12.5%"   → percent, 1,250 basis points, written to the nearest 10
 *   "7 months"→ duration, 7 months, written to the nearest whole month
 * The matcher (match.ts) then decides whether a fact equals it at that precision.
 */

export interface DateParts {
  year?: number;
  month?: number;
  day?: number;
  quarter?: number;
}

export interface Extracted {
  /** The number as written. */
  text: string;
  index: number;
  end: number;
  kind: NumberKind;
  /** Value in the base unit: cents, basis points, months, or a plain count. Unused for dates and times. */
  value: number;
  /** The precision it was written at, in the base unit. */
  step: number;
  /** The number as a person reads it ("$150K" → 150000, "20%" → 20). Used to match founder-typed numbers. */
  magnitude: number;
  /** True when the text marks it negative: a minus sign, brackets, or the word "negative". */
  negative: boolean;
  date?: DateParts;
  /** `HH:MM` for times. */
  time?: string;
  /** "days" or "weeks" for durations that are not in months. */
  countUnit?: string;
}

const MONTH_INDEX: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};
const MONTH_WORD =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const SMALL: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const SMALL_WORD = `(?:${Object.keys(SMALL).join('|')})`;
/** "twenty-four", "thirty six". */
const SPELLED = `(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ](?:one|two|three|four|five|six|seven|eight|nine)|${SMALL_WORD})`;

function spelledValue(words: string): number {
  return words
    .toLowerCase()
    .split(/[- ]/)
    .reduce((sum, w) => sum + (SMALL[w] ?? 0), 0);
}

const NUM = '\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?';
const SUFFIX = '(?:thousand|million|billion|bn|mm|[kmb])';
const SUFFIX_SCALE: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mm: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
};

/** Digits as written → the value and how many decimals were written. */
function parseDigits(raw: string): { n: number; decimals: number } {
  const clean = raw.replace(/,/g, '');
  const dot = clean.indexOf('.');
  return { n: Number(clean), decimals: dot === -1 ? 0 : clean.length - dot - 1 };
}

/** The value and precision of `raw` in a base unit that is `perUnit` per 1 (e.g. 100 cents per dollar). */
function scaled(raw: string, suffix: string | undefined, perUnit: number) {
  const { n, decimals } = parseDigits(raw);
  const scale = (suffix ? (SUFFIX_SCALE[suffix.toLowerCase()] ?? 1) : 1) * perUnit;
  const step = scale / 10 ** decimals;
  return { value: Math.round(n * scale * 1000) / 1000, step, magnitude: n * (scale / perUnit) };
}

/** Units and nouns after which a spelled-out number is a real quantity ("two engineers"). */
const QUANTITY_NOUN =
  '(?:customers?|clients?|users?|subscribers?|subscriptions?|accounts?|engineers?|developers?|hires?|employees?|people|persons?|staff|contractors?|vendors?|suppliers?|invoices?|payments?|transactions?|records?|rows?|items?|deals?|times|x|percent|per cent|dollars?|cents?|months?|years?|weeks?|days?|quarters?)';
/** After these, a spelled-out number is structure, not a quantity ("two things to note"). */
const STRUCTURE_NOUN =
  '(?:things?|reasons?|ways?|options?|parts?|steps?|points?|questions?|numbers?|figures?|sides?|kinds?|types?|places?|of (?:them|these|those|the))';

interface Rule {
  re: RegExp;
  /** `null`: not a number after all, leave the characters alone. `'skip'`: claim them, record nothing. */
  read(m: RegExpExecArray): Omit<Extracted, 'text' | 'index' | 'end'> | null | 'skip';
}

const isNeg = (m: RegExpExecArray): boolean => Boolean(m.groups?.neg) || Boolean(m.groups?.paren);
const NEG = '(?<neg>(?<![\\w,.])[-−]\\s?|\\bnegative\\s+|\\bminus\\s+)?';

const date = (d: DateParts): Omit<Extracted, 'text' | 'index' | 'end'> => ({
  kind: 'date',
  value: 0,
  step: 0,
  magnitude: d.year ?? d.day ?? 0,
  negative: false,
  date: d,
});
const fullYear = (y: string): number => (y.length === 2 ? 2000 + Number(y) : Number(y));

const RULES: Rule[] = [
  // --- dates ---------------------------------------------------------------
  {
    re: /\b(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?\b/g,
    read: (m) => date({ year: Number(m[1]), month: Number(m[2]), ...(m[3] ? { day: Number(m[3]) } : {}) }),
  },
  {
    // "November 12, 2026", "Nov 12th 2026", "November 12"
    re: new RegExp(
      `\\b(${MONTH_WORD})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?![\\d,.]*\\d)`,
      'gi',
    ),
    read: (m) =>
      Number(m[2]) >= 1 && Number(m[2]) <= 31
        ? date({
            month: MONTH_INDEX[(m[1] as string).toLowerCase()] as number,
            day: Number(m[2]),
            ...(m[3] ? { year: Number(m[3]) } : {}),
          })
        : null,
  },
  {
    // "12 November 2026", "12th of November"
    re: new RegExp(
      `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_WORD})\\b\\.?(?:,?\\s+(\\d{4}))?`,
      'gi',
    ),
    read: (m) =>
      Number(m[1]) >= 1 && Number(m[1]) <= 31
        ? date({
            day: Number(m[1]),
            month: MONTH_INDEX[(m[2] as string).toLowerCase()] as number,
            ...(m[3] ? { year: Number(m[3]) } : {}),
          })
        : null,
  },
  {
    // "March 2027", "Nov. 2026", "Sept '26"
    re: new RegExp(`\\b(${MONTH_WORD})\\.?,?\\s+(?:of\\s+)?(\\d{4}|'\\d{2})\\b`, 'gi'),
    read: (m) =>
      date({
        month: MONTH_INDEX[(m[1] as string).toLowerCase()] as number,
        year: fullYear((m[2] as string).replace("'", '')),
      }),
  },
  {
    re: /\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\/(\d{4}|\d{2})\b/g,
    read: (m) => date({ month: Number(m[1]), day: Number(m[2]), year: fullYear(m[3] as string) }),
  },
  {
    re: /\b(0?[1-9]|1[0-2])\/((?:19|20)\d{2})\b/g,
    read: (m) => date({ month: Number(m[1]), year: Number(m[2]) }),
  },
  {
    // "Q1 2027", "Q3", "Q4 '26"
    re: /\bQ([1-4])(?:[\s-]*(?:of\s+)?((?:19|20)\d{2}|'\d{2}))?\b/g,
    read: (m) => date({ quarter: Number(m[1]), ...(m[2] ? { year: fullYear(m[2].replace("'", '')) } : {}) }),
  },
  {
    re: /\bFY\s?((?:19|20)\d{2}|\d{2})\b/g,
    read: (m) => date({ year: fullYear(m[1] as string) }),
  },
  // --- times ---------------------------------------------------------------
  {
    re: /\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?:\s?(am|pm))?\b/gi,
    read: (m) => {
      let h = Number(m[1]);
      const ap = m[3]?.toLowerCase();
      if (ap === 'pm' && h < 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
      return {
        kind: 'time',
        value: 0,
        step: 0,
        magnitude: h,
        negative: false,
        time: `${String(h).padStart(2, '0')}:${m[2]}`,
      };
    },
  },
  // --- money ---------------------------------------------------------------
  {
    // "$17,200", "-$1,200", "($1,200)", "$17.2K", "$1.2M", "$ 3 million"
    re: new RegExp(`${NEG}(?<paren>\\()?(?:US)?\\$\\s?(?<num>${NUM})\\s?(?<suf>${SUFFIX})?(?![\\w])`, 'gi'),
    read: (m) => ({
      kind: 'money',
      ...scaled(m.groups?.num as string, m.groups?.suf, 100),
      negative: isNeg(m),
    }),
  },
  {
    // "17,200 dollars", "1.2 million USD", "USD 500"
    re: new RegExp(`${NEG}(?<num>${NUM})\\s?(?<suf>${SUFFIX})?\\s?(?:dollars|usd|bucks)\\b`, 'gi'),
    read: (m) => ({
      kind: 'money',
      ...scaled(m.groups?.num as string, m.groups?.suf, 100),
      negative: isNeg(m),
    }),
  },
  {
    re: new RegExp(`${NEG}\\bUSD\\s?(?<num>${NUM})\\s?(?<suf>${SUFFIX})?(?![\\w])`, 'gi'),
    read: (m) => ({
      kind: 'money',
      ...scaled(m.groups?.num as string, m.groups?.suf, 100),
      negative: isNeg(m),
    }),
  },
  {
    re: new RegExp(`(?<num>${NUM})\\s?cents\\b`, 'gi'),
    read: (m) => ({ kind: 'money', ...scaled(m.groups?.num as string, undefined, 1), negative: false }),
  },
  // --- percentages ---------------------------------------------------------
  {
    re: new RegExp(`${NEG}(?<num>${NUM})\\s?(?:bps|basis points?)\\b`, 'gi'),
    read: (m) => ({ kind: 'percent', ...scaled(m.groups?.num as string, undefined, 1), negative: isNeg(m) }),
  },
  {
    re: new RegExp(`${NEG}(?<num>${NUM})\\s?(?:%|percent(?:age points?)?\\b|per cent\\b|pp\\b|pts\\b)`, 'gi'),
    read: (m) => ({
      kind: 'percent',
      ...scaled(m.groups?.num as string, undefined, 100),
      negative: isNeg(m),
    }),
  },
  {
    re: new RegExp(`\\b(${SPELLED})\\s(?:percent|per cent)\\b`, 'gi'),
    read: (m) => {
      const n = spelledValue(m[1] as string);
      return { kind: 'percent', value: n * 100, step: 100, magnitude: n, negative: false };
    },
  },
  // --- durations -----------------------------------------------------------
  {
    re: /\b(?:a|one) year and a half\b/gi,
    read: () => ({ kind: 'duration', value: 18, step: 1, magnitude: 18, negative: false }),
  },
  {
    re: /\b(?:a|one) month and a half\b/gi,
    read: () => ({ kind: 'duration', value: 1.5, step: 0.1, magnitude: 1.5, negative: false }),
  },
  {
    re: new RegExp(`\\b(${SPELLED}) and a half (years?|months?)\\b`, 'gi'),
    read: (m) => {
      const n = spelledValue(m[1] as string) + 0.5;
      const years = /^year/i.test(m[2] as string);
      return {
        kind: 'duration',
        value: years ? n * 12 : n,
        step: years ? 6 : 0.1,
        magnitude: n,
        negative: false,
      };
    },
  },
  {
    re: /\bhalf a year\b/gi,
    read: () => ({ kind: 'duration', value: 6, step: 1, magnitude: 6, negative: false }),
  },
  {
    // "a year of runway", "a year's worth of cash"
    re: /\ba (year|month)(?:'s)?(?: worth)? of (?:runway|cash)\b/gi,
    read: (m) => {
      const v = /year/i.test(m[1] as string) ? 12 : 1;
      return { kind: 'duration', value: v, step: 1, magnitude: 1, negative: false };
    },
  },
  {
    re: /\ba couple of (months|years)\b/gi,
    read: (m) => ({
      kind: 'duration',
      value: /year/i.test(m[1] as string) ? 24 : 2,
      step: 1,
      magnitude: 2,
      negative: false,
    }),
  },
  {
    // "7.2 months", "24-month", "14 mos"
    re: new RegExp(`${NEG}(?<num>${NUM})[\\s-]?(?:months?|mos?)\\b`, 'gi'),
    read: (m) => ({ kind: 'duration', ...scaled(m.groups?.num as string, undefined, 1), negative: isNeg(m) }),
  },
  {
    re: new RegExp(`(?<num>${NUM})[\\s-]?(?:years?|yrs?)\\b`, 'gi'),
    read: (m) => {
      const s = scaled(m.groups?.num as string, undefined, 12);
      return { kind: 'duration', value: s.value, step: s.step, magnitude: s.magnitude, negative: false };
    },
  },
  {
    re: new RegExp(`(?<num>${NUM})[\\s-]?(?<unit>days?|weeks?)\\b`, 'gi'),
    read: (m) => ({
      kind: 'count',
      ...scaled(m.groups?.num as string, undefined, 1),
      negative: false,
      countUnit: (m.groups?.unit as string).toLowerCase().replace(/s$/, '') + 's',
    }),
  },
  {
    re: new RegExp(`\\b(${SPELLED})[\\s-](years?|months?)\\b`, 'gi'),
    read: (m) => {
      const n = spelledValue(m[1] as string);
      const years = /^year/i.test(m[2] as string);
      return {
        kind: 'duration',
        value: years ? n * 12 : n,
        step: years ? 12 : 1,
        magnitude: n,
        negative: false,
      };
    },
  },
  // --- fractions in words --------------------------------------------------
  {
    re: /\b(?:first|second|1st|2nd|latter|other) half\b/gi,
    read: () => 'skip', // a period ("the first half of the year"), not a quantity
  },
  {
    re: /\b(?:(?:a|one)[- ]half|half)(?: of)?\b/gi,
    read: () => ({ kind: 'percent', value: 5000, step: 100, magnitude: 50, negative: false }),
  },
  {
    re: /\b(a|one|two)[- ]thirds?(?: of)?\b/gi,
    read: (m) => {
      const two = /two/i.test(m[1] as string);
      return {
        kind: 'percent',
        value: two ? 6667 : 3333,
        step: 100,
        magnitude: two ? 67 : 33,
        negative: false,
      };
    },
  },
  {
    re: /\b(a|one|three)[- ]quarters? of\b/gi,
    read: (m) => {
      const three = /three/i.test(m[1] as string);
      return {
        kind: 'percent',
        value: three ? 7500 : 2500,
        step: 100,
        magnitude: three ? 75 : 25,
        negative: false,
      };
    },
  },
  {
    re: /\b(?:doubled?|doubling|twice|tripled?|tripling|halved|halving)\b/gi,
    read: (m) => {
      const w = (m[0] as string).toLowerCase();
      const v = w.startsWith('trip') ? 3 : w.startsWith('halv') ? 0.5 : 2;
      return { kind: 'count', value: v, step: 1, magnitude: v, negative: false, countUnit: 'times' };
    },
  },
  // --- multiples, ordinals, plain numbers ----------------------------------
  {
    re: new RegExp(`(?<num>${NUM})\\s?[x×](?![\\w])`, 'gi'),
    read: (m) => ({
      kind: 'count',
      ...scaled(m.groups?.num as string, undefined, 1),
      negative: false,
      countUnit: 'times',
    }),
  },
  {
    re: /\b((?:19|20)\d{2})\b(?![,.]?\d)/g,
    read: (m) => date({ year: Number(m[1]) }),
  },
  {
    re: new RegExp(
      `${NEG}(?<![\\w.])(?<num>${NUM})(?:st|nd|rd|th)?\\s?(?<suf>${SUFFIX})?(?![\\w]|\\.\\d)`,
      'gi',
    ),
    read: (m) => ({
      kind: 'count',
      ...scaled(m.groups?.num as string, m.groups?.suf, 1),
      negative: isNeg(m),
    }),
  },
  // --- spelled-out small numbers -------------------------------------------
  {
    // "one" and "zero" are only quantities when a counted thing follows directly ("one customer").
    re: new RegExp(`\\b(one|zero)\\b(?=[\\s-]+${QUANTITY_NOUN}\\b)`, 'gi'),
    read: (m) => {
      const n = spelledValue(m[1] as string);
      return { kind: 'count', value: n, step: 1, magnitude: n, negative: false };
    },
  },
  {
    // Two and above, wherever they stand, unless what follows is structure ("two things").
    re: new RegExp(`\\b(${SPELLED})\\b(?!\\s+${STRUCTURE_NOUN}\\b)`, 'gi'),
    read: (m) => {
      const n = spelledValue(m[1] as string);
      return n >= 2 ? { kind: 'count', value: n, step: 1, magnitude: n, negative: false } : null;
    },
  },
];

/**
 * Every number in `text`, in reading order. Rules run in a fixed order and each claims its
 * characters, so "$17.2K" is read once, as money, and never again as "17.2" or "2".
 */
export function extractNumbers(text: string): Extracted[] {
  const taken = new Array<boolean>(text.length).fill(false);
  const found: Extracted[] = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(text)) !== null) {
      if (m[0].length === 0) {
        rule.re.lastIndex += 1;
        continue;
      }
      const start = m.index;
      const end = start + m[0].length;
      let free = true;
      for (let i = start; i < end; i++) if (taken[i]) free = false;
      if (!free) continue;
      const read = rule.read(m);
      if (read === null) {
        rule.re.lastIndex = start + 1;
        continue;
      }
      for (let i = start; i < end; i++) taken[i] = true;
      if (read !== 'skip') found.push({ text: m[0].trim(), index: start, end, ...read });
    }
  }
  found.sort((a, b) => a.index - b.index);
  return inheritRangeUnits(text, found);
}

/**
 * Ranges: in "6 to 8 months", "6–8%" and "$10–12K" the first number borrows the unit of the second.
 */
function inheritRangeUnits(text: string, found: Extracted[]): Extracted[] {
  for (let i = 0; i + 1 < found.length; i++) {
    const a = found[i] as Extracted;
    const b = found[i + 1] as Extracted;
    const between = text.slice(a.end, b.index);
    if (!/^\s?(?:-|–|—|to|and|or)\s?$/i.test(between)) continue;
    const aBare = a.kind === 'count' && !a.countUnit;
    if (aBare && (b.kind === 'duration' || b.kind === 'percent')) {
      const perUnit = b.kind === 'percent' ? 100 : /year|yr/i.test(b.text) ? 12 : 1;
      found[i] = { ...a, kind: b.kind, value: a.value * perUnit, step: a.step * perUnit };
    } else if (aBare && b.kind === 'count' && b.countUnit) {
      found[i] = { ...a, countUnit: b.countUnit };
    } else if (a.kind === 'money' && b.kind !== 'money' && b.kind === 'count') {
      // "$10–12K": the second number is money too, and both share the suffix.
      const suffix = b.text.match(new RegExp(`${SUFFIX}$`, 'i'))?.[0];
      const scale = suffix ? (SUFFIX_SCALE[suffix.toLowerCase()] ?? 1) : 1;
      found[i + 1] = { ...b, kind: 'money', value: b.value * 100, step: b.step * 100 };
      if (scale > 1 && a.step === 100)
        found[i] = { ...a, value: a.value * scale, step: a.step * scale, magnitude: a.magnitude * scale };
    }
  }
  return found;
}
