import type { Fact, FactPack } from '../facts/types';
import { brandChecked } from './contract';
import type {
  AcceptedNumber,
  AnswerChecker,
  CheckInput,
  CheckResult,
  FailedNumber,
  NumberProvenance,
} from './contract';
import { extractNumbers } from './extract';
import type { DateParts, Extracted } from './extract';

/**
 * The number checker (S11.3.2). Every number in a drafted answer must be:
 *   1. a fact from this conversation's tool results, at the precision the rounding rules allow; or
 *   2. a number the founder typed in this conversation; or
 *   3. a number the founder stated in a memory, in a sentence that says so ("you told me"); or
 *   4. on the short allow-list of harmless numbers below.
 * Anything else fails the draft. The rules are written out in docs/ai/checker.md.
 */

const EPS = 1e-6;

/** The allow-list. Each entry is a named rule; nothing else is ever waved through. */
export const ALLOW_RULES = {
  /** "1." or "2)" at the start of a line: a list position, not a quantity. */
  listMarker: 'list-marker',
  /** A number inside words quoted exactly from the customer's own data (a memo, a vendor name). */
  quotedData: 'inside-quoted-data',
  /** Part of a run id, fact id or row id that a tool returned. */
  knownId: 'known-id',
  /** The date of the run's own stamp: "data as of" and "last synced". */
  runStamp: 'run-stamp-date',
} as const;

interface Span {
  start: number;
  end: number;
  rule: string;
}

function occurrences(text: string, needle: string, rule: string): Span[] {
  const spans: Span[] = [];
  if (needle.length === 0) return spans;
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length))
    spans.push({ start: at, end: at + needle.length, rule });
  return spans;
}

function collectFacts(packs: FactPack[]): Fact[] {
  const seen = new Map<string, Fact>();
  for (const p of packs)
    for (const f of [...p.facts, ...p.rules, ...p.missing.flatMap((m) => m.facts)]) seen.set(f.id, f);
  return [...seen.values()];
}

interface DateCandidate extends DateParts {
  provenance: NumberProvenance;
}

function isoParts(iso: string): DateParts {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { ...(y ? { year: y } : {}), ...(m ? { month: m } : {}), ...(d ? { day: d } : {}) };
}

function dateCandidates(packs: FactPack[], facts: Fact[]): DateCandidate[] {
  const out: DateCandidate[] = [];
  for (const f of facts) {
    const provenance: NumberProvenance = { from: 'fact', factId: f.id };
    if (f.unit === 'date') out.push({ ...isoParts(f.value), provenance });
    if (f.period.kind === 'month' || f.period.kind === 'forecast_month')
      out.push({ ...isoParts(f.period.month), provenance });
    if (f.period.kind === 'as_of') out.push({ ...isoParts(f.period.date), provenance });
  }
  for (const p of packs) {
    if (!p.stamp) continue;
    const provenance: NumberProvenance = { from: 'allowed', rule: ALLOW_RULES.runStamp };
    out.push(
      { ...isoParts(p.stamp.dataAsOf), provenance },
      { ...isoParts(p.stamp.lastSyncedAt), provenance },
    );
  }
  return out;
}

/** Does a written date agree with a known date? Every part that was written must match. */
function dateAgrees(written: DateParts, known: DateParts): boolean {
  if (written.year !== undefined && written.year !== known.year) return false;
  if (written.month !== undefined && written.month !== known.month) return false;
  if (written.day !== undefined && written.day !== known.day) return false;
  if (written.quarter !== undefined) {
    // A quarter with no year is too loose to check against data; it must come from the founder.
    if (written.year === undefined || known.month === undefined) return false;
    if (Math.ceil(known.month / 3) !== written.quarter) return false;
  }
  return true;
}

/** Money, percentages and large counts: the fact, rounded half away from zero to the written precision. */
function roundsTo(fact: number, written: Extracted): boolean {
  const rounded = Math.round(Math.abs(fact) / written.step + EPS) * written.step;
  return Math.abs(rounded - Math.abs(written.value)) < Math.max(EPS, written.step * 1e-6);
}

/** Months are never rounded up: the fact, cut down to the written precision. */
function truncatesTo(fact: number, written: Extracted): boolean {
  const cut = Math.floor(Math.abs(fact) / written.step + EPS) * written.step;
  return Math.abs(cut - Math.abs(written.value)) < Math.max(EPS, written.step * 1e-6);
}

function signOk(fact: number, written: Extracted): boolean {
  // An explicit minus or brackets must be a negative fact. A bare number may be either
  // ("burn fell by $3,000" for a change of -$3,000); direction words are not numbers.
  return !written.negative || fact < 0;
}

function matchFact(
  n: Extracted,
  facts: Fact[],
  dates: DateCandidate[],
  times: Set<string>,
): NumberProvenance | null {
  const cite = (f: Fact): NumberProvenance => ({ from: 'fact', factId: f.id });
  switch (n.kind) {
    case 'money': {
      const f = facts.find((x) => x.unit === 'cents' && signOk(x.value, n) && roundsTo(x.value, n));
      return f ? cite(f) : null;
    }
    case 'percent': {
      const f = facts.find((x) => x.unit === 'bps' && signOk(x.value, n) && roundsTo(x.value, n));
      return f ? cite(f) : null;
    }
    case 'duration': {
      const f =
        facts.find((x) => x.unit === 'months' && signOk(x.value, n) && truncatesTo(x.value, n)) ??
        facts.find((x) => x.unit === 'count' && n.step === 1 && x.value === n.value);
      return f ? cite(f) : null;
    }
    case 'count': {
      if (n.countUnit === 'times') return null; // "doubled", "3x": never a saved fact
      const f = facts.find(
        (x) =>
          x.unit === 'count' &&
          signOk(x.value, n) &&
          (n.step === 1 ? x.value === Math.abs(n.value) || x.value === n.value : roundsTo(x.value, n)),
      );
      return f ? cite(f) : null;
    }
    case 'date':
      return (n.date && dates.find((d) => dateAgrees(n.date as DateParts, d))?.provenance) ?? null;
    case 'time':
      return n.time && times.has(n.time) ? { from: 'allowed', rule: ALLOW_RULES.runStamp } : null;
  }
}

/** Does a number in the answer repeat one the founder wrote? */
function sameAsTyped(n: Extracted, typed: Extracted): boolean {
  if (n.kind === 'date' || typed.kind === 'date') {
    if (n.kind !== 'date' || typed.kind !== 'date' || !n.date || !typed.date) return false;
    const w = n.date;
    const k = typed.date;
    return (
      (w.year === undefined || w.year === k.year) &&
      (w.month === undefined || w.month === k.month) &&
      (w.day === undefined || w.day === k.day) &&
      (w.quarter === undefined || w.quarter === k.quarter)
    );
  }
  if (n.kind === 'time' || typed.kind === 'time') return n.kind === typed.kind && n.time === typed.time;
  if (n.kind === typed.kind)
    return Math.abs(Math.abs(n.value) - Math.abs(typed.value)) <= Math.max(n.step, typed.step) / 2 + EPS;
  // "150k" typed without a dollar sign, or "20" for "20%": a bare number matches by what it reads as.
  const bare = (x: Extracted) => x.kind === 'count' && !x.countUnit;
  return (bare(n) || bare(typed)) && Math.abs(n.magnitude - typed.magnitude) < EPS;
}

/** A sentence that says the number came from the founder. */
const ATTRIBUTED =
  /\byou (?:told|said|mentioned|shared|noted|planned|decided|wrote|set|asked)\b|\byou(?:'re| are) (?:planning|aiming|hoping|targeting)\b|\byou (?:plan|want|aim|hope|expect|intend)\b|\byour (?:plan|goal|target|note|aim|budget)\b|\bas you (?:said|put it|mentioned)\b|\baccording to you\b/i;

function sentenceAround(text: string, index: number): string {
  const before = text.slice(0, index);
  const start =
    Math.max(
      before.lastIndexOf('. '),
      before.lastIndexOf('! '),
      before.lastIndexOf('? '),
      before.lastIndexOf('\n'),
    ) + 1;
  const rest = text.slice(index);
  const stop = rest.search(/[.!?](?:\s|$)|\n/);
  return text.slice(start, stop === -1 ? text.length : index + stop + 1);
}

const REASON: Record<Extracted['kind'], string> = {
  money: 'this amount is not in the saved numbers',
  percent: 'this percentage is not in the saved numbers',
  duration: 'this length of time is not in the saved numbers',
  date: 'this date is not in the saved numbers',
  count: 'this number is not in the saved numbers',
  time: 'this time is not in the saved numbers',
};

export function checkAnswer(input: CheckInput): CheckResult {
  const { text, packs } = input;
  const facts = collectFacts(packs);
  const dates = dateCandidates(packs, facts);
  const times = new Set(
    packs.flatMap((p) =>
      p.stamp && p.stamp.lastSyncedAt.length >= 16 ? [p.stamp.lastSyncedAt.slice(11, 16)] : [],
    ),
  );

  const allowed: Span[] = [];
  for (const m of text.matchAll(/^[ \t]*(?:[-*]\s+)?(\d{1,2})[.)](?=\s)/gm))
    allowed.push({ start: m.index, end: m.index + m[0].length, rule: ALLOW_RULES.listMarker });
  for (const f of facts)
    if (f.unit === 'text') allowed.push(...occurrences(text, f.value, ALLOW_RULES.quotedData));
  const ids = new Set<string>();
  for (const f of facts) {
    ids.add(f.id).add(f.source.runId);
    if (f.source.rowsRef) ids.add(f.source.rowsRef);
    if (f.source.rowId) ids.add(f.source.rowId);
  }
  for (const p of packs) if (p.stamp) ids.add(p.stamp.runId).add(p.stamp.rulesVersion);
  for (const id of ids) allowed.push(...occurrences(text, id, ALLOW_RULES.knownId));

  const typed = input.founderMessages.flatMap((m) => extractNumbers(m));
  const remembered = (input.memories ?? []).map((m) => ({
    memoryId: m.memoryId,
    numbers: extractNumbers(m.text),
  }));

  const accepted: AcceptedNumber[] = [];
  const failures: FailedNumber[] = [];
  for (const n of extractNumbers(text)) {
    const base = { text: n.text, kind: n.kind, index: n.index };
    const span = allowed.find((s) => n.index >= s.start && n.end <= s.end);
    if (span) {
      accepted.push({ ...base, provenance: { from: 'allowed', rule: span.rule } });
      continue;
    }
    const fromFact = matchFact(n, facts, dates, times);
    if (fromFact) {
      accepted.push({ ...base, provenance: fromFact });
      continue;
    }
    if (typed.some((t) => sameAsTyped(n, t))) {
      accepted.push({ ...base, provenance: { from: 'founder' } });
      continue;
    }
    const memory = remembered.find((r) => r.numbers.some((t) => sameAsTyped(n, t)));
    if (memory) {
      if (ATTRIBUTED.test(sentenceAround(text, n.index)))
        accepted.push({ ...base, provenance: { from: 'memory', memoryId: memory.memoryId } });
      else
        failures.push({
          ...base,
          reason:
            'this number comes from something the founder said earlier, so the sentence must say so ("you told me")',
        });
      continue;
    }
    failures.push({ ...base, reason: REASON[n.kind] });
  }

  if (failures.length > 0) return { ok: false, failures, accepted };
  const cited = [
    ...new Set(accepted.flatMap((a) => (a.provenance.from === 'fact' ? [a.provenance.factId] : []))),
  ];
  const memoryIds = [
    ...new Set(accepted.flatMap((a) => (a.provenance.from === 'memory' ? [a.provenance.memoryId] : []))),
  ];
  return { ok: true, text: brandChecked(text), accepted, citedFactIds: cited, memoryIds };
}

/** The checker the pipeline uses. */
export function createDefaultChecker(): AnswerChecker {
  return { check: checkAnswer };
}

/** The one rewrite request (S11.3.3): names every failing number and says what to do instead. */
export function rewriteRequest(marker: string, failures: FailedNumber[]): string {
  const named = failures.map((f) => `"${f.text}" (${f.reason})`).join('; ');
  return (
    `${marker} Your draft was not shown to the founder. These numbers could not be matched to a tool result or to something the founder typed: ${named}. ` +
    'Write the answer again using only numbers that appear in the tool results, written the way the facts give them. ' +
    'If the answer needs a number you do not have, say "I don\'t have that yet" and what is missing. Do not mention this check.'
  );
}
