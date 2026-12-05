// Named facts (5 Dec 2026) · "give me details of Bayview": Nova looks the name up in the saved run and
// answers from saved figures only, through the whole pipeline and the number checker. The company is shaped
// like Sandbox Co's gap with made-up names (packages/ai/src/testing/bayview.ts); every expected figure is
// quoted there: $431,600.00 over the year, $50,400.00 in November, $358,680.00 in the bank on 30 Nov.
import { describe, expect, it } from 'vitest';
import { checkAnswer } from '../checker/check';
import type { FactPack } from '../facts/types';
import { nameAsked, StandInModel } from '../model/standin';
import { ask } from '../pipeline/ask';
import { createToolset } from '../tools/toolset';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../testing/engine-source';
import { BAYVIEW_COMPANY_ID, BAYVIEW_NOW, bayviewEngineSource } from '../testing/bayview';
import { engineRunReader } from './engine-reader';
import { matchesName } from './reader';

const reader = () => engineRunReader({ source: bayviewEngineSource() });

async function askBayview(question: string) {
  const packs: FactPack[] = [];
  const answer = await ask(
    { question },
    {
      companyId: BAYVIEW_COMPANY_ID,
      reader: reader(),
      model: new StandInModel(),
      now: () => BAYVIEW_NOW,
      onFactPack: (p) => packs.push(p),
    },
  );
  return { answer, packs };
}

describe('looking a name up (find_name)', () => {
  it('matches the typed words at the start of words in the name, case and punctuation ignored', () => {
    expect(matchesName('Bayview Operating', 'bayview')).toBe(true);
    expect(matchesName('Bayview Members', 'Bayview mem')).toBe(true);
    expect(matchesName('Checking (Operating)', 'operating')).toBe(true);
    expect(matchesName('Bayview Operating', 'view')).toBe(false);
    expect(matchesName('Bayview Operating', '  ')).toBe(false);
  });

  it('finds the customer and the bank account, each with its saved figures', async () => {
    const found = await reader().named!(BAYVIEW_COMPANY_ID, 'run-bayview-1', { name: 'Bayview' });
    expect(found.map((m) => [m.kind, m.name, m.id])).toEqual([
      ['customer_money_in', 'Bayview Members', 'qb:customer:42'],
      ['bank_account', 'Bayview Operating', 'qb:account:9001'],
    ]);
    const [customer, bank] = found;
    const of = (m: typeof customer, family: string) => m!.figures.filter((f) => f.family === family);
    expect(of(customer, 'cash_revenue_by_customer')).toHaveLength(12);
    expect(of(customer, 'cash_revenue_by_customer').at(-1)).toMatchObject({
      period: { kind: 'month', month: '2026-11' },
      valueCents: 5_040_000,
    });
    expect(of(customer, 'cash_revenue_by_customer_12m')).toEqual([
      expect.objectContaining({ period: { kind: 'as_of', date: '2026-12-04' }, valueCents: 43_160_000 }),
    ]);
    expect(customer!.yearMonths).toBe(12);
    expect(of(bank, 'cash_month_end_by_account').at(-1)).toMatchObject({
      period: { kind: 'month', month: '2026-11' },
      valueCents: 35_868_000,
    });
    expect(of(bank, 'available_cash_by_account')).toHaveLength(1);
  });

  it('keeps to the months asked for', async () => {
    const [customer] = await reader().named!(BAYVIEW_COMPANY_ID, 'run-bayview-1', {
      name: 'Bayview Members',
      fromMonth: '2026-09',
      toMonth: '2026-10',
    });
    expect(
      customer!.figures.filter((f) => f.family === 'cash_revenue_by_customer').map((f) => f.valueCents),
    ).toEqual([4_400_000, 4_755_000]);
  });

  it('finds names in the practice company too: a vendor and a bank account (docs/data/answer-key.csv)', async () => {
    const { source } = pretendEngineSource();
    const found = await engineRunReader({ source }).named!(ENGINE_COMPANY_ID, 'run-practice-1', {
      name: 'Harlan Street',
    });
    expect(found.map((m) => [m.kind, m.name])).toEqual([['vendor', 'Harlan Street Properties']]);
    // answer-key.csv: expense_by_vendor:qb:vendor:202,2026-04,,450000,cents,Harlan Street Properties
    expect(
      found[0]!.figures.find((f) => f.period.kind === 'month' && f.period.month === '2026-04'),
    ).toMatchObject({ valueCents: 450_000 });
    void ENGINE_NOW;
  });

  it('the tool gives each figure as a fact with its rows, and says plainly when nothing matches', async () => {
    const tools = createToolset({
      companyId: BAYVIEW_COMPANY_ID,
      reader: reader(),
      now: () => BAYVIEW_NOW,
    });
    const found = await tools.execute('find_name', { name: 'Bayview' });
    if (!found.ok) throw new Error('find_name failed');
    const year = found.pack.facts.find((f) => f.metric === 'cash_revenue_by_customer_12m:qb:customer:42');
    expect(year).toMatchObject({
      unit: 'cents',
      value: 43_160_000,
      label: '"Bayview Members": money in from this customer over the last twelve complete months',
      source: { rowsRef: 'run:cash_revenue_by_customer_12m:qb:customer:42|as-of|' },
    });
    expect(found.pack.facts.find((f) => f.metric === 'named.1.kind')).toMatchObject({
      value: 'a customer in QuickBooks who paid money in',
    });

    const none = await tools.execute('find_name', { name: 'Nobody Ltd' });
    if (!none.ok) throw new Error('find_name failed');
    expect(none.pack.facts).toEqual([]);
    expect(none.pack.missing.map((m) => m.message)).toContain(
      'No customer, bank account, vendor, spending account or plan with that name is in your saved numbers.',
    );
  });
});

describe('what makes up money in and cash (get_drivers)', () => {
  it('splits Cash Revenue by customer and cash by bank account, from the saved rows', async () => {
    const r = reader();
    const money = await r.drivers(BAYVIEW_COMPANY_ID, 'run-bayview-1', { metric: 'cash_revenue' });
    expect(money).toMatchObject({
      month: '2026-11',
      items: [{ name: 'Bayview Members', currentCents: 5_040_000 }],
    });
    const cash = await r.drivers(BAYVIEW_COMPANY_ID, 'run-bayview-1', { metric: 'cash_month_end' });
    expect(cash!.items.map((i) => [i.name, i.currentCents])).toEqual([
      ['Bayview Operating', 35_868_000],
      ['Checking', 120_100],
      ['Savings', 80_000],
    ]);
    const today = await r.drivers(BAYVIEW_COMPANY_ID, 'run-bayview-1', { metric: 'available_cash' });
    expect(today!.period).toEqual({ kind: 'as_of', date: '2026-12-04' });
  });
});

describe('"give me details of Bayview" (the stand-in, whole pipeline)', () => {
  it('reads the name from the question, and leaves ordinary questions alone', () => {
    expect(nameAsked('give me details of Bayview')).toBe('Bayview');
    expect(nameAsked('Tell me about Bayview Members?')).toBe('Bayview Members');
    expect(nameAsked('How much did Acme pay us last month?')).toBe('Acme');
    expect(nameAsked('tell me about my runway')).toBeUndefined();
    expect(nameAsked('how much does hosting cost?')).toBeUndefined();
    expect(nameAsked('How much did we spend in October?')).toBeUndefined();
  });

  it('answers with the saved figures, and every number passes the checker', async () => {
    const { answer, packs } = await askBayview('give me details of Bayview');
    expect(packs.map((p) => p.tool)).toEqual(['find_name']);
    const text = String(answer.text);
    expect(text).toContain('Bayview Members');
    expect(text).toContain('$431,600');
    expect(text).toContain('$50,400');
    expect(text).toContain('Bayview Operating');
    expect(text).toContain('$358,680');
    expect(text).not.toMatch(/can't find|don't have that/i);
  });

  it('the checker refuses a total the engine did not save', async () => {
    const tools = createToolset({
      companyId: BAYVIEW_COMPANY_ID,
      reader: reader(),
      now: () => BAYVIEW_NOW,
    });
    const found = await tools.execute('find_name', { name: 'Bayview Members', from_month: '2026-10' });
    if (!found.ok) throw new Error('find_name failed');
    // October and November only: $47,550.00 + $50,400.00 = $97,950.00 is a sum Nova would have made up.
    const made = checkAnswer({
      text: 'Bayview Members paid in $97,950.00 over October and November.',
      packs: [found.pack],
      founderMessages: [],
    });
    expect(made.ok).toBe(false);
    const saved = checkAnswer({
      text: 'Bayview Members paid in $50,400.00 in November 2026, and $431,600.00 over the last twelve complete months.',
      packs: [found.pack],
      founderMessages: [],
    });
    expect(saved.ok).toBe(true);
  });
});
