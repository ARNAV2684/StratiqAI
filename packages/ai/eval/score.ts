/**
 * S11.6.2 · Scoring one answer, and the report for a run of the question bank.
 *
 * Six checks per question, each pass or fail (a check that does not apply is left out):
 *   numbers       every expected number is a fact the answer cites, with the answer key's value;
 *   sources       an answer that says numbers names its run and its facts;
 *   checker       the draft passed the number checker the first time;
 *   plain         plain English: no engine names (`net_cash_burn`), units (`months_x100`) or raw cents;
 *   honest        "I don't have that yet" / "not available yet" where expected, and nothing it must not say;
 *   kind          the right kind of answer (answer, don't know, refusal, clarify) and the right drafts;
 * and since S11.8.6:
 *   evidence      the evidence line carries the read API's own counts for the headline number;
 *   clarify       the clarifying question is asked when it should be, and only then;
 *   sure          "how sure" is the level the facts give, with a reason and never a percentage.
 */
import type { Fact, FactPack } from '../src/facts/types';
import type { Answer } from '../src/pipeline/answer';
import { decodeRowsRef } from '../src/run/engine-reader';
import type { Category, EvalQuestion, ExpectedNumber } from './questions';

export const CHECKS = [
  'numbers',
  'sources',
  'checker',
  'plain',
  'honest',
  'kind',
  'evidence',
  'clarify',
  'sure',
] as const;

/**
 * The rows behind an answer's headline number as the engine's read API counts them (S8.8.2), or null
 * when the answer has no headline number that opens rows.
 */
export type EvidenceTruth = {
  factId: string;
  quickbooksRows: number;
  stripeRows: number;
  stripeInvoices: number;
} | null;
export type CheckName = (typeof CHECKS)[number];

export interface QuestionScore {
  id: string;
  category: Category;
  question: string;
  kind: Answer['kind'];
  text: string;
  checks: Partial<Record<CheckName, boolean>>;
  /** Why each failed check failed, in words. */
  notes: string[];
  passed: boolean;
}

const monthOfFact = (f: Fact): string | null =>
  f.period.kind === 'month' || f.period.kind === 'forecast_month'
    ? f.period.month
    : f.period.kind === 'as_of'
      ? f.period.date.slice(0, 7)
      : null;

/** Does a cited fact carry this expected answer-key row? */
function matches(f: Fact, e: ExpectedNumber, dataAsOfMonth: string | null): boolean {
  // A part of a breakdown (`mrr.driver.1.current`) and a saved change (`mrr.change_mom`, an insight
  // row) name their saved row in their source key.
  const savedRow = f.source.rowsRef ? decodeRowsRef(f.source.rowsRef) : null;
  const filedUnder = /\.driver\.|\.change_mom(_pct)?$/.test(f.metric);
  const metric = filedUnder && savedRow ? savedRow.metric : f.metric;
  if (metric !== e.metric || typeof f.value !== 'number' || f.value !== e.value) return false;
  const scenario = e.scenario === '' || e.scenario === undefined ? 'actual' : e.scenario;
  if (f.scenario !== scenario) return false;
  if (e.period === 'as-of') return f.period.kind === 'as_of' || f.period.kind === 'forecast';
  // A month: a complete month, or the month to date (an as-of figure in that month).
  return monthOfFact(f) === e.period || (f.period.kind === 'as_of' && dataAsOfMonth === e.period);
}

const ENGINE_WORDS = /\b[a-z]+(?:_[a-z0-9]+)+\b|\bmonths_x100\b|\byyyymm\b|\bppm\b|\bbp\b/;

export function scoreAnswer(
  q: EvalQuestion,
  answer: Answer,
  packs: FactPack[],
  truth: EvidenceTruth = null,
): QuestionScore {
  const checks: QuestionScore['checks'] = {};
  const notes: string[] = [];
  const byId = new Map<string, Fact>();
  for (const p of packs)
    for (const f of [...p.facts, ...p.rules, ...p.missing.flatMap((m) => m.facts)]) byId.set(f.id, f);
  const cited = answer.sources.factIds.map((id) => byId.get(id)).filter((f): f is Fact => f !== undefined);
  const asOfMonth = answer.dataAsOf?.slice(0, 7) ?? null;

  if (q.expect.numbers && q.expect.numbers.length > 0) {
    // The expected fact was read, and the answer says its value: it cites that fact, or another fact
    // with the same value and unit (the checker cites one fact per number; our MRR and Stripe's can be equal).
    const read = [...byId.values()];
    const said = (e: ExpectedNumber) => {
      const fact = read.find((f) => matches(f, e, asOfMonth));
      return (
        fact !== undefined &&
        cited.some((c) => c.id === fact.id || (c.unit === fact.unit && c.value === fact.value))
      );
    };
    const missing = q.expect.numbers.filter((e) => !said(e));
    checks.numbers = missing.length === 0;
    for (const e of missing)
      notes.push(`missing ${e.metric} ${e.period}${e.scenario ? ` ${e.scenario}` : ''} = ${e.value}`);
  }

  if (answer.kind === 'answer' && cited.some((f) => f.unit !== 'text' && f.unit !== 'date')) {
    checks.sources = answer.sources.runIds.length > 0 && answer.dataAsOf !== null;
    if (!checks.sources) notes.push('an answer with numbers but no run or "data as of"');
  }

  if (answer.meta.checker.attempts > 0) {
    checks.checker = answer.meta.checker.passedFirstTime;
    if (!checks.checker) notes.push('the first draft failed the number checker');
  }

  const raw = (q.expect.numbers ?? []).filter((e) => Math.abs(e.value) >= 10_000).map((e) => String(e.value));
  const engineWord = answer.text.match(ENGINE_WORDS)?.[0];
  const rawCents = raw.find((r) => answer.text.includes(r));
  checks.plain = !engineWord && !rawCents;
  if (engineWord) notes.push(`engine word in the text: "${engineWord}"`);
  if (rawCents) notes.push(`a raw engine value in the text: ${rawCents}`);

  if (q.expect.says || q.expect.neverSays) {
    const missingSay = (q.expect.says ?? []).filter((re) => !re.test(answer.text));
    const badSay = (q.expect.neverSays ?? []).filter((re) => re.test(answer.text));
    checks.honest = missingSay.length === 0 && badSay.length === 0;
    for (const re of missingSay) notes.push(`does not say ${re}`);
    for (const re of badSay) notes.push(`says ${re}, which it must not`);
  }

  const offers = (answer.offers ?? []).map((o) => o.kind);
  const wantOffers = q.expect.offers ?? [];
  const rightOffers = offers.length === wantOffers.length && offers.every((o, i) => o === wantOffers[i]);
  const rightClarify = answer.kind !== 'clarify' || (answer.clarify?.options.length ?? 0) >= 2;
  checks.kind = answer.kind === q.expect.kind && rightOffers && rightClarify;
  if (answer.kind !== q.expect.kind) notes.push(`kind ${answer.kind}, expected ${q.expect.kind}`);
  if (!rightOffers) notes.push(`offers [${offers.join(', ')}], expected [${wantOffers.join(', ')}]`);

  // S11.8.6 · The evidence line: the read API's own counts, for the headline number.
  if (truth) {
    const behind = truth.quickbooksRows + truth.stripeRows > 0;
    const e = answer.evidence;
    checks.evidence = behind
      ? e !== undefined &&
        e.factId === truth.factId &&
        e.quickbooksRows === truth.quickbooksRows &&
        e.stripeRows === truth.stripeRows &&
        e.stripeInvoices === truth.stripeInvoices
      : e === undefined;
    if (!checks.evidence)
      notes.push(
        e
          ? `evidence ${e.quickbooksRows}/${e.stripeRows}/${e.stripeInvoices}, the read API counts ${truth.quickbooksRows}/${truth.stripeRows}/${truth.stripeInvoices}`
          : 'no evidence line for a headline number with rows behind it',
      );
  }

  // S11.8.6 · The clarifying question fires when it should, and only then.
  checks.clarify = (answer.kind === 'clarify') === (q.expect.kind === 'clarify');
  if (!checks.clarify)
    notes.push(
      answer.kind === 'clarify'
        ? 'asked a clarifying question it should not'
        : 'did not ask the clarifying question',
    );

  // S11.8.6 · "How sure" matches the facts: the expected level, a reason, never a percentage.
  if (q.expect.sure) {
    const sure = answer.howSure;
    const percent = sure?.reasons.find((r) => /\d\s*%|percent/i.test(r));
    checks.sure = sure !== undefined && sure.level === q.expect.sure && sure.reasons.length > 0 && !percent;
    if (!checks.sure)
      notes.push(
        !sure
          ? 'no "how sure"'
          : percent
            ? `a percentage in "how sure": "${percent}"`
            : `"how sure" ${sure.level}, expected ${q.expect.sure}`,
      );
  }

  const passed = Object.values(checks).every(Boolean);
  return {
    id: q.id,
    category: q.category,
    question: q.question,
    kind: answer.kind,
    text: answer.text,
    checks,
    notes,
    passed,
  };
}

export interface EvalReport {
  model: string;
  promptVersion: string;
  questions: number;
  passed: number;
  /** Share of questions each check passed on, out of those it applied to (0 to 1). */
  rates: Record<CheckName, { passed: number; of: number }>;
  byCategory: Record<string, { passed: number; of: number }>;
  scores: QuestionScore[];
}

export function buildReport(scores: QuestionScore[], model: string, promptVersion: string): EvalReport {
  const rates = Object.fromEntries(CHECKS.map((c) => [c, { passed: 0, of: 0 }])) as EvalReport['rates'];
  const byCategory: EvalReport['byCategory'] = {};
  for (const s of scores) {
    for (const c of CHECKS) {
      const v = s.checks[c];
      if (v === undefined) continue;
      rates[c].of += 1;
      if (v) rates[c].passed += 1;
    }
    const cat = (byCategory[s.category] ??= { passed: 0, of: 0 });
    cat.of += 1;
    if (s.passed) cat.passed += 1;
  }
  return {
    model,
    promptVersion,
    questions: scores.length,
    passed: scores.filter((s) => s.passed).length,
    rates,
    byCategory,
    scores,
  };
}

/** The report as Markdown, for the run log and `docs/ai/eval.md`. */
export function reportMarkdown(r: EvalReport): string {
  const lines = [
    `**Model:** ${r.model} · **prompt:** ${r.promptVersion} · **questions:** ${r.questions} · **passed:** ${r.passed} of ${r.questions}`,
    '',
    '| Check | Passed |',
    '| --- | --- |',
    ...CHECKS.map((c) => `| ${c} | ${r.rates[c].passed} of ${r.rates[c].of} |`),
    '',
    '| Category | Passed |',
    '| --- | --- |',
    ...Object.entries(r.byCategory).map(([c, v]) => `| ${c} | ${v.passed} of ${v.of} |`),
  ];
  const failed = r.scores.filter((s) => !s.passed);
  if (failed.length > 0) {
    lines.push('', '**Failed:**', '');
    for (const s of failed) lines.push(`- \`${s.id}\` "${s.question}": ${s.notes.join('; ')}`);
  }
  return lines.join('\n');
}
