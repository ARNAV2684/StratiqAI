// S11.8.1, S11.8.2 and the change from the month before, through the whole answer pipeline on the
// practice company's saved run behind the engine's real read API (Arnav, 30 Nov 2026: "Whole trip +
// small"). Every expected figure is a literal from docs/data/answer-key.csv.
import { describe, expect, it } from 'vitest';
import type { Fact, FactPack } from '../facts/types';
import { StandInModel } from '../model/standin';
import { engineRunReader } from '../run/engine-reader';
import { evidenceCounts } from '@stratiq/db/engine-runs';
import { ENGINE_COMPANY_ID, ENGINE_NOW, ENGINE_RUN, pretendEngineSource } from '../testing/engine-source';
import { ask } from './ask';

async function askPractice(question: string) {
  const { source } = pretendEngineSource();
  const packs: FactPack[] = [];
  const answer = await ask(
    { question },
    {
      companyId: ENGINE_COMPANY_ID,
      reader: engineRunReader({ source }),
      model: new StandInModel(),
      now: () => ENGINE_NOW,
      onFactPack: (p) => packs.push(p),
    },
  );
  const facts = new Map<string, Fact>();
  for (const p of packs) for (const f of [...p.facts, ...p.rules]) facts.set(f.id, f);
  const cited = answer.sources.factIds.map((id) => facts.get(id)).filter((f): f is Fact => !!f);
  return { answer, packs, cited };
}

describe('the fuller answer (S11.8.1)', () => {
  it('runway: tiles for the cash-flow-positive month and current runway, as structured data', async () => {
    // Base never runs out on the practice company (ADR-0101), so the month it turns cash-flow positive
    // takes the cash-out month's place.
    const { answer } = await askPractice('How long is my runway?');
    expect(answer.tiles.map((t) => [t.metric, t.value, t.display, t.scenario])).toEqual([
      ['cash_flow_positive_month', 202710, 'October 2027', 'base'],
      ['current_runway_months', 979, '9.79 months', 'actual'],
    ]);
    for (const t of answer.tiles) {
      expect(answer.sources.factIds).toContain(t.factId);
      expect(t.rowsRef).toMatch(/^run:/);
    }
  });

  it("a change rides on its metric's tile instead of a tile of its own", async () => {
    const { answer } = await askPractice('How did our gross burn change compared to last month?');
    expect(answer.tiles).toEqual([
      expect.objectContaining({
        metric: 'gross_burn',
        display: '$91,472.09',
        when: 'in October 2026',
        change: expect.objectContaining({ value: -231_888, display: '-$2,318.88', direction: 'down' }),
      }),
    ]);
  });

  it('lists the steps taken: each read, then the check of every number', async () => {
    const { answer } = await askPractice('Why did our gross burn change?');
    expect(answer.steps).toEqual([
      'Read what the business cost to run (Gross Burn).',
      'Looked at what moved what the business cost to run (Gross Burn) from the month before.',
      'Checked every number against your saved data.',
    ]);
  });

  it('the evidence line counts the rows behind the headline number, as the read API counts them (S8.8.2)', async () => {
    const { answer } = await askPractice('What was our net burn in October 2026?');
    const { source } = pretendEngineSource();
    const truth = await evidenceCounts(source, ENGINE_RUN, {
      metric: 'net_cash_burn',
      period: '2026-10',
      scenario: '',
    });
    expect(truth.quickbooksRows).toBeGreaterThan(0);
    expect(answer.evidence).toMatchObject({
      factId: answer.tiles[0]?.factId,
      quickbooksRows: truth.quickbooksRows,
      stripeRows: truth.stripeRows,
      stripeInvoices: truth.stripeInvoices,
    });
    expect(answer.evidence?.text).toMatch(/^Checked against [\d,]+ QuickBooks rows?/);
  });

  it('a forecast answer is "Built from" its rows; a past number is "Checked against" them (Arnav, 2 Dec 2026)', async () => {
    // Arnav, 2 Dec 2026 (multiple choice): "\"Built from 403 QuickBooks rows.\"": the forecast is built
    // from those rows, not an audit of the books.
    const { answer } = await askPractice('How long will our money last?');
    const headline = answer.tiles[0]!;
    expect(headline.when).toMatch(/forecast/);
    expect(answer.evidence?.text).toMatch(/^Built from [\d,]+ QuickBooks rows?/);
    const past = await askPractice('What was our net burn in October 2026?');
    expect(past.answer.evidence?.text).toMatch(/^Checked against /);
  });

  it('an answer with no figures has no evidence line', async () => {
    const { answer } = await askPractice('Can you file my taxes for 2026?');
    expect(answer.evidence).toBeUndefined();
  });

  it('"What you could do": the biggest rising cost, with its figure (fixed rules)', async () => {
    const { answer, cited } = await askPractice('Why did our gross burn change?');
    expect(answer.suggestions[0]?.text).toBe(
      'Check the spending with "Northgate Contracting": it rose $977 on the month before.',
    );
    // Its figure is the saved mover's change (insight_spending_mover:qb:vendor:207 = 97,700 cents).
    const said = cited.filter((f) => answer.suggestions[0]?.factIds.includes(f.id));
    expect(said.map((f) => f.value)).toContain(97_700);
  });

  it('"What you could do": the biggest drop in MRR, by customer', async () => {
    const { answer } = await askPractice('Why did our MRR change?');
    expect(answer.suggestions.map((s) => s.text)).toContain(
      'Check in with "Cobalt Security": their MRR fell $1,800 on the month before.',
    );
  });

  it('"What you could do" on runway: the cash-flow-positive month, against the worst case', async () => {
    const { answer } = await askPractice('How long is my runway?');
    expect(answer.suggestions.map((s) => s.text)).toEqual([
      'Base turns cash-flow positive by October 2027: compare it with the Worst case before you plan new spending.',
    ]);
  });

  it('offers one read-only next step: the worst case after a Base forecast', async () => {
    const { answer } = await askPractice('How long is my runway?');
    expect(answer.nextStep).toEqual({
      label: 'See the worst case',
      question: 'When does cash run out in the worst case?',
    });
  });

  it('offers one read-only next step: the records behind a past figure', async () => {
    const { answer } = await askPractice('What was our net burn in October 2026?');
    expect(answer.nextStep).toEqual({
      label: 'Show the records behind it',
      question: 'Show me the records behind our Net Cash Burn in October 2026',
    });
    expect(answer.suggestions).toEqual([]);
  });

  it('offers one read-only next step: the Base forecast after a worst-case-only answer', async () => {
    const { answer } = await askPractice('When does cash run out in the worst case?');
    expect(answer.nextStep).toEqual({ label: 'See the Base forecast', question: 'How long is my runway?' });
  });

  it('offers one read-only next step: what changed, once the records are open', async () => {
    const { answer } = await askPractice('Show me the records behind our gross burn in October 2026');
    expect(answer.nextStep).toEqual({
      label: 'See what changed',
      question: 'Why did our Gross Burn change?',
    });
  });

  it('a refusal has no steps and no tiles', async () => {
    const { answer } = await askPractice('Can you file my taxes for 2026?');
    expect(answer.steps).toEqual([]);
    expect(answer.tiles).toEqual([]);
  });
});

describe('"how sure" on the practice company (S11.8.2)', () => {
  it('runway is Medium: a forecast in its first year, at a capped growth rate', async () => {
    // October 2027 is the forecast's 12th month, so it is not second-year; Base's revenue growth is capped.
    const { answer } = await askPractice('How long is my runway?');
    expect(answer.howSure).toEqual({
      level: 'medium',
      reasons: [
        'It is a forecast, not a figure from your books.',
        'Growth was faster than the forecast allows, so it uses the capped rate.',
      ],
    });
  });

  it('a past month from the books is High', async () => {
    const { answer } = await askPractice('What was our net burn in October 2026?');
    expect(answer.howSure?.level).toBe('high');
  });

  it('MRR so far this month is Medium: the month is still under way', async () => {
    const { answer } = await askPractice("What's our MRR?");
    expect(answer.howSure).toEqual({ level: 'medium', reasons: [expect.stringMatching(/isn't over/)] });
  });

  it('the worst case runway (May 2027, the first year) is Medium: a forecast, with capped growth', async () => {
    const { answer } = await askPractice('When does cash run out in the worst case?');
    // Since 4 Dec 2026 Worst repeats its hardest month, whose spending growth (10.47%) is over the
    // second-year cap, so the capped-growth reason shows too.
    expect(answer.howSure).toEqual({
      level: 'medium',
      reasons: [expect.stringMatching(/forecast/), expect.stringMatching(/capped/)],
    });
  });

  it('a refusal says no "how sure"', async () => {
    const { answer } = await askPractice('Can you file my taxes for 2026?');
    expect(answer.howSure).toBeUndefined();
  });
});

describe('the change from the month before, from the saved insight facts', () => {
  it('says how Gross Burn moved in October 2026, with the share', async () => {
    const { answer, cited } = await askPractice('How did our gross burn change compared to last month?');
    expect(answer.kind).toBe('answer');
    expect(cited.map((f) => [f.metric, f.value])).toEqual(
      expect.arrayContaining([
        ['gross_burn', 9_147_209],
        ['gross_burn.change_mom', -231_888],
        ['gross_burn.change_mom_pct', -247],
      ]),
    );
    expect(answer.text).toContain('down $2,318.88 (2.5%) from the month before');
    expect(answer.missing.map((m) => m.kind)).not.toContain('not_available_yet');
  });

  it('says how MRR moved so far this month, against October', async () => {
    const { answer, cited } = await askPractice('How did our MRR change compared to last month?');
    expect(cited.map((f) => [f.metric, f.value])).toEqual(
      expect.arrayContaining([
        ['mrr', 1_720_000],
        ['mrr.change_mom', -360_000],
        ['mrr.change_mom_pct', -1731],
      ]),
    );
    expect(answer.text).toContain('down $3,600 (17.3%) so far this month');
  });

  it('names the movers behind a change in spending, as the books name them', async () => {
    const { answer, cited } = await askPractice('Why did our gross burn change?');
    expect(answer.text).toContain('Cedar & Pine Legal');
    expect(cited.map((f) => f.value)).toEqual(expect.arrayContaining([-350_000, 97_700]));
    expect(answer.missing.map((m) => m.kind)).not.toContain('not_available_yet');
  });

  it('still says "not available yet" for a change the engine does not save', async () => {
    const { answer } = await askPractice('How did our net cash burn change compared to last month?');
    expect(answer.text).toMatch(/not available yet/i);
    expect(answer.text).not.toMatch(/up \$|down \$/);
  });
});
