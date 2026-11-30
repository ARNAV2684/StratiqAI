/**
 * Run the question bank (S11.6.1–S11.6.2) and score it.
 *
 * It runs on the scripted stand-in model, over the practice company's saved run behind the engine's
 * real read API (`engineRunReader`), through the whole pipeline and the real number checker. It never
 * calls a paid model (Arnav, 30 Nov 2026: any charged call is explained and agreed first). A live run
 * on Claude is a separate step, asked for first (docs/ai/eval.md).
 */
import type { FactPack } from '../src/facts/types';
import type { ModelClient } from '../src/model/types';
import { StandInModel } from '../src/model/standin';
import { ask } from '../src/pipeline/ask';
import { PROMPT_VERSION } from '../src/prompts';
import { engineRunReader } from '../src/run/engine-reader';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../src/testing/engine-source';
import { NO_RUN_QUESTIONS, QUESTIONS, type EvalQuestion } from './questions';
import { buildReport, scoreAnswer, type EvalReport, type QuestionScore } from './score';

export async function runQuestion(
  q: EvalQuestion,
  model: ModelClient = new StandInModel(),
): Promise<QuestionScore> {
  const { source } = pretendEngineSource({ noRun: NO_RUN_QUESTIONS.has(q.id) });
  const packs: FactPack[] = [];
  const answer = await ask(
    { question: q.question, ...(q.history ? { history: q.history } : {}) },
    {
      companyId: ENGINE_COMPANY_ID,
      reader: engineRunReader({ source }),
      model,
      now: () => ENGINE_NOW,
      onFactPack: (p) => packs.push(p),
    },
  );
  return scoreAnswer(q, answer, packs);
}

export async function runEval(model: ModelClient = new StandInModel()): Promise<EvalReport> {
  const scores: QuestionScore[] = [];
  for (const q of QUESTIONS) scores.push(await runQuestion(q, model));
  return buildReport(scores, model.id, PROMPT_VERSION);
}
