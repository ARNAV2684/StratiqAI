/**
 * Run the question bank (S11.6.1–S11.6.2) and score it.
 *
 * It runs on the scripted stand-in model, over the practice company's saved run behind the engine's
 * real read API (`engineRunReader`), through the whole pipeline and the real number checker. It never
 * calls a paid model (Arnav, 30 Nov 2026: any charged call is explained and agreed first). A live run
 * on Claude is a separate step, asked for first (docs/ai/eval.md).
 */
import { trialRun } from '@stratiq/db/decisions';
import { evidenceCounts, latestRun } from '@stratiq/db/engine-runs';
import type { FactPack } from '../src/facts/types';
import type { Answer } from '../src/pipeline/answer';
import type { ModelClient } from '../src/model/types';
import type { CheckerLog } from '../src/checker/contract';
import { StandInModel } from '../src/model/standin';
import { ask } from '../src/pipeline/ask';
import { PROMPT_VERSION } from '../src/prompts';
import { decodeRowsRef, engineRunReader } from '../src/run/engine-reader';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../src/testing/engine-source';
import { pretendWhatIfs } from '../src/testing/what-ifs';
import { NO_RUN_QUESTIONS, QUESTIONS, WHAT_IF_QUESTIONS, type EvalQuestion } from './questions';
import { buildReport, scoreAnswer, type EvalReport, type EvidenceTruth, type QuestionScore } from './score';

/**
 * Ask one question, and count the rows behind the answer's headline number with the engine's read API
 * itself (`evidenceCounts`, S8.8.2): the truth the evidence check compares Nova's line with (S11.8.6).
 */
export async function answerQuestion(
  q: EvalQuestion,
  model: ModelClient = new StandInModel(),
  /** Where drafts the number checker turned down are written (the live run reports them). */
  checkerLog?: CheckerLog,
): Promise<{ answer: Answer; packs: FactPack[]; truth: EvidenceTruth }> {
  const whatIf = WHAT_IF_QUESTIONS.has(q.id);
  const { source } = pretendEngineSource({ noRun: NO_RUN_QUESTIONS.has(q.id), whatIf });
  // S10's reads, as the chat route passes them in; nothing saved unless the question has a what-if.
  const whatIfs = pretendWhatIfs(source, { none: !whatIf });
  const packs: FactPack[] = [];
  const answer = await ask(
    { question: q.question, ...(q.history ? { history: q.history } : {}) },
    {
      companyId: ENGINE_COMPANY_ID,
      // S10's trial too, as the chat route passes it (S11.8.7): the engine tries a hire, nothing saved.
      reader: engineRunReader({
        source,
        whatIfs,
        tryWhatIf: (companyId, whatIf) => trialRun(source, companyId, whatIf),
      }),
      model,
      now: () => ENGINE_NOW,
      onFactPack: (p) => packs.push(p),
      ...(checkerLog ? { checkerLog } : {}),
    },
  );
  const headline = answer.tiles[0];
  const key = headline?.rowsRef ? decodeRowsRef(headline.rowsRef) : null;
  const run = key ? await latestRun(source, ENGINE_COMPANY_ID) : null;
  const truth: EvidenceTruth =
    headline && key && run ? { factId: headline.factId, ...(await evidenceCounts(source, run, key)) } : null;
  return { answer, packs, truth };
}

export async function runQuestion(
  q: EvalQuestion,
  model: ModelClient = new StandInModel(),
): Promise<QuestionScore> {
  const { answer, packs, truth } = await answerQuestion(q, model);
  return scoreAnswer(q, answer, packs, truth);
}

export async function runEval(model: ModelClient = new StandInModel()): Promise<EvalReport> {
  const scores: QuestionScore[] = [];
  for (const q of QUESTIONS) scores.push(await runQuestion(q, model));
  return buildReport(scores, model.id, PROMPT_VERSION);
}
