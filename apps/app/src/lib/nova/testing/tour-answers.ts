/**
 * For tests only: Nova's real answers on the practice tour (the practice company's saved run, the whole
 * pipeline, the free stand-in), as the browser gets them. Nothing here calls a paid model.
 */
import { StandInModel, engineRunReader } from '@stratiq/ai';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import { practiceSource } from '@/lib/run/drill';
import { prepareAsk } from '../ask-flow';
import type { NovaAnswer } from '../chat-types';
import { PRACTICE_NOW } from '../practice';

export async function answersOnTheTour(questions: readonly string[]): Promise<[string, NovaAnswer][]> {
  const out: [string, NovaAnswer][] = [];
  for (const question of questions) {
    const outcome = await prepareAsk(
      { question },
      {
        mode: 'practice',
        companyId: PRACTICE_CO_ID,
        reader: engineRunReader({ source: practiceSource }),
        model: new StandInModel(),
        now: () => PRACTICE_NOW,
      },
    );
    if (outcome.kind !== 'stream') throw new Error(`refused: ${question}`);
    for await (const e of outcome.events) if (e.type === 'answer') out.push([question, e.answer]);
  }
  return out;
}
