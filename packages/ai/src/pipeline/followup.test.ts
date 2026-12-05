// Fix (5 Dec 2026) · A follow-up's card shows only its own figures. Seen twice on Sandbox Co: after "Give me
// details of …", "tell me about Nobody Ltd" said no such name exists but showed the earlier customer's
// $431,600 as a tile; after "how long is my runway?", "What is our MRR?" showed an MRR tile, then a runway
// tile. The answers' closing "as of December 4, 2026" was credited to the first saved figure with that date,
// and the chat's earlier figures come first. The company is made up (packages/ai/src/testing/bayview.ts),
// where $431,600.00 over the year is quoted.
import { describe, expect, it } from 'vitest';
import type { FactPack } from '../facts/types';
import { StandInModel } from '../model/standin';
import type { ModelClient } from '../model/types';
import { engineRunReader } from '../run/engine-reader';
import { BAYVIEW_COMPANY_ID, BAYVIEW_NOW, bayviewEngineSource } from '../testing/bayview';
import { ScriptedModel } from '../testing/harness';
import type { Answer } from './answer';
import { ask, type PriorTurn } from './ask';

/** One chat: each question gets the chat's earlier turns and the figures its earlier answers read. */
async function chat(questions: { question: string; model?: ModelClient }[]): Promise<Answer[]> {
  const reader = engineRunReader({ source: bayviewEngineSource() });
  const priorPacks: FactPack[] = [];
  const history: PriorTurn[] = [];
  const answers: Answer[] = [];
  for (const { question, model } of questions) {
    const packs: FactPack[] = [];
    const answer = await ask(
      { question, history: [...history], priorPacks: [...priorPacks] },
      {
        companyId: BAYVIEW_COMPANY_ID,
        reader,
        model: model ?? new StandInModel(),
        now: () => BAYVIEW_NOW,
        onFactPack: (p) => packs.push(p),
      },
    );
    answers.push(answer);
    priorPacks.push(...packs);
    history.push({ role: 'user', text: question }, { role: 'assistant', text: answer.text });
  }
  return answers;
}

describe("a follow-up's card shows only its own figures", () => {
  it('"no such name" after a name lookup: no tile, records, next step or "how sure" from the earlier answer', async () => {
    const [, nobody] = await chat([
      { question: 'Give me details of Bayview' },
      { question: 'tell me about Nobody Ltd' },
    ]);
    expect(nobody!.text).toMatch(
      /^No customer, bank account, vendor, spending account or plan with that name/,
    );
    expect(nobody!.text).not.toContain('431,600');
    expect(nobody!.tiles).toEqual([]);
    expect(nobody!.sources.factIds).toEqual([]);
    expect(nobody!.sources.rows).toEqual([]);
    expect(nobody!.evidence).toBeUndefined();
    expect(nobody!.nextStep).toBeUndefined();
    expect(nobody!.howSure).toBeUndefined();
  });

  it('MRR after runway: the MRR tile only, no runway tile', async () => {
    const [runway, mrr] = await chat([
      { question: 'And how long is my runway?' },
      { question: 'What is our MRR?' },
    ]);
    expect(runway!.tiles.map((t) => t.metric)).toEqual(['cash_flow_positive_month', 'current_runway_months']);
    expect(mrr!.tiles.map((t) => t.metric)).toEqual(['mrr']);
    expect(mrr!.sources.factIds).toEqual([expect.stringContaining(':mrr:')]);
  });

  it('a figure the follow-up repeats from an earlier answer still gets its tile', async () => {
    const [, repeat] = await chat([
      { question: 'Give me details of Bayview' },
      {
        question: 'Remind me what they paid over the year?',
        model: new ScriptedModel([
          {
            text: 'Money in from Bayview Members over the last twelve complete months was $431,600. These numbers cover up to December 4, 2026.',
          },
        ]),
      },
    ]);
    expect(repeat!.kind).toBe('answer');
    expect(repeat!.tiles.map((t) => [t.metric, t.display])).toEqual([
      ['cash_revenue_by_customer_12m:qb:customer:42', '$431,600'],
    ]);
  });
});
