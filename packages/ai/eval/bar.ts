/**
 * S11.6.4 · The bar for release (docs/ai/eval.md). Accepted by Arnav on 30 Nov 2026: "The proposed bar
 * (Recommended)". A change to it is his.
 *
 * The three checks added by S11.8.6 (evidence, clarify, sure) are held at 100% here as a proposal
 * waiting for his word; until he answers they are the only part of the bar that is not his.
 */
import type { CheckName, EvalReport } from './score';

/** The smallest share of questions each check must pass on (1 = every one). */
export const RELEASE_BAR: Record<CheckName, number> & { questions: number } = {
  /** Every expected number is there, with the answer key's value. */
  numbers: 1,
  /** Every answer with numbers names its run and "data as of". */
  sources: 1,
  /** Drafts pass the checker the first time on at least 95% of questions (every shown answer passes, always). */
  checker: 0.95,
  /** Plain English on every answer. */
  plain: 1,
  /** An honest "don't know" or "not available yet" every time one is due. */
  honest: 1,
  /** The right kind of answer (answer, don't know, refusal, clarify) on at least 95%. */
  kind: 0.95,
  /** S11.8.6, proposed: the evidence line carries the read API's own counts on every answer with a headline number. */
  evidence: 1,
  /** S11.8.6, proposed: the clarifying question is asked when it should be, and only then, on every question. */
  clarify: 1,
  /** S11.8.6, proposed: "how sure" matches the facts on every answer that says numbers. */
  sure: 1,
  /** Of all questions, the share that pass every check. */
  questions: 0.95,
};

export function meetsBar(report: EvalReport, bar = RELEASE_BAR): { failures: string[] } {
  const failures: string[] = [];
  for (const [check, { passed, of }] of Object.entries(report.rates)) {
    const need = bar[check as CheckName];
    if (of > 0 && passed / of < need)
      failures.push(`${check}: ${passed} of ${of}, the bar is ${need * 100}%`);
  }
  if (report.passed / report.questions < bar.questions)
    failures.push(`questions: ${report.passed} of ${report.questions}, the bar is ${bar.questions * 100}%`);
  return { failures };
}
