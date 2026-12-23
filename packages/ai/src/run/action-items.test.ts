// S11.1.1 with S13 · "What needs my attention?": Nova reads the saved Action required list (what the checks on
// the books found), most urgent first, with what to do about each. Read only. Until the server passes the list
// in, it is still "not available yet"; a list with nothing on it is said as that, never as "I don't have that".
import { describe, expect, it } from 'vitest';
import type { FactPack } from '../facts/types';
import { StandInModel } from '../model/standin';
import { ask } from '../pipeline/ask';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../testing/engine-source';
import { createToolset } from '../tools/toolset';
import { engineRunReader } from './engine-reader';
import type { ActionItem } from './types';

const item = (id: string, over: Partial<ActionItem> = {}): ActionItem => ({
  id,
  companyId: ENGINE_COMPANY_ID,
  priority: 'medium',
  check: 'possible_duplicate',
  title: `Title of ${id}`,
  message: `Message of ${id}.`,
  fix: `Fix of ${id}.`,
  status: 'open',
  createdAt: '2026-11-18T02:20:00Z',
  ...over,
});

const GAP = item('gap', {
  priority: 'high',
  title: 'Stripe and QuickBooks revenue differ in October 2026',
  message:
    'In October 2026, QuickBooks shows $55,000.50 of revenue and Stripe shows $41,200 of MRR: $13,800.50 apart.',
  fix: 'Check that every payout is recorded in QuickBooks.',
});

function setup(items: ActionItem[]) {
  const asked: { companyId: string; status?: string }[] = [];
  const reader = engineRunReader({
    source: pretendEngineSource({}).source,
    actionItems: async (companyId, q) => {
      asked.push({ companyId, ...q });
      return items;
    },
  });
  const toolset = createToolset({ companyId: ENGINE_COMPANY_ID, reader, now: () => ENGINE_NOW });
  return { reader, toolset, asked };
}

async function read(items: ActionItem[], input: Record<string, unknown> = {}): Promise<FactPack> {
  const r = await setup(items).toolset.execute('get_action_items', input);
  if (!r.ok) throw new Error(r.error.message);
  return r.pack;
}

const answerTo = async (question: string, items: ActionItem[]) =>
  ask(
    { question },
    {
      companyId: ENGINE_COMPANY_ID,
      reader: setup(items).reader,
      model: new StandInModel(),
      now: () => ENGINE_NOW,
    },
  );

describe('get_action_items on the saved list', () => {
  it('gives each item its title, what was found, what to do and when it was raised', async () => {
    const p = await read([GAP]);
    const of = (name: string) => p.facts.find((f) => f.metric === `action.gap.${name}`);
    expect(of('title')).toMatchObject({ value: GAP.title, quotedData: true });
    expect(of('message')).toMatchObject({ value: GAP.message, quotedData: true });
    expect(of('fix')).toMatchObject({ value: GAP.fix, quotedData: true });
    expect(of('raised_on')).toMatchObject({ value: '2026-11-18' });
    expect(of('title')?.label).toContain('high priority');
    expect(p.missing.map((m) => m.kind)).not.toContain('not_available_yet');
  });

  it('puts High first, then Medium, Low and good news, whatever order the list comes in', async () => {
    const p = await read([
      item('news', { priority: 'good_news' }),
      item('low', { priority: 'low' }),
      item('medium'),
      item('high', { priority: 'high' }),
    ]);
    const order = p.facts.filter((f) => f.metric.endsWith('.title')).map((f) => f.metric);
    expect(order).toEqual([
      'action.high.title',
      'action.medium.title',
      'action.low.title',
      'action.news.title',
    ]);
  });

  it('says how many there are of each kind, so the count is a saved figure', async () => {
    const p = await read([GAP, item('a'), item('b'), item('news', { priority: 'good_news' })]);
    const count = (name: string) => p.facts.find((f) => f.metric === `action_items.${name}`)?.value;
    expect([count('high'), count('medium'), count('low'), count('good_news')]).toEqual([1, 2, 0, 1]);
  });

  it('hands over the 20 most urgent of a long list, and still counts them all', async () => {
    const many = Array.from({ length: 30 }, (_, i) => item(`m${i}`));
    const p = await read([...many, GAP]);
    const titles = p.facts.filter((f) => f.metric.endsWith('.title'));
    expect(titles).toHaveLength(20);
    expect(titles[0]?.metric).toBe('action.gap.title');
    expect(p.facts.find((f) => f.metric === 'action_items.medium')?.value).toBe(30);
  });

  it('asks for the open ones unless told otherwise, for the signed-in company only', async () => {
    const s = setup([]);
    await s.toolset.execute('get_action_items', {});
    await s.toolset.execute('get_action_items', { status: 'dismissed' });
    expect(s.asked).toEqual([
      { companyId: ENGINE_COMPANY_ID, status: 'open' },
      { companyId: ENGINE_COMPANY_ID, status: 'dismissed' },
    ]);
  });

  it('an item with no known date carries none', async () => {
    const p = await read([item('undated', { createdAt: null })]);
    expect(p.facts.some((f) => f.metric === 'action.undated.raised_on')).toBe(false);
    expect(p.facts.find((f) => f.metric === 'action.undated.title')?.period).toEqual({
      kind: 'as_of',
      date: '2026-11-19',
    });
  });
});

describe('"What needs my attention?" (the free stand-in, through the number checker)', () => {
  it('names the most urgent first, in the saved words, with what to do', async () => {
    const a = await answerTo('What needs my attention?', [item('later'), GAP]);
    expect(a.text).toContain(GAP.message);
    expect(a.text).toContain(GAP.fix!);
    expect(a.text.indexOf('Stripe and QuickBooks')).toBeLessThan(a.text.indexOf('Title of later'));
    expect(a.text).not.toMatch(/not available yet|don't have that/i);
  });

  it('with nothing open, says so plainly', async () => {
    const a = await answerTo('What needs my attention?', []);
    expect(a.text).toMatch(/nothing needs your attention/i);
    expect(a.text).not.toMatch(/don't have that/i);
  });

  it('understands "any alerts?" too', async () => {
    expect((await answerTo('Do I have any alerts?', [GAP])).text).toContain(GAP.message);
  });

  it('keeps a long list short: five items, then where the rest are', async () => {
    const a = await answerTo(
      'What needs my attention?',
      Array.from({ length: 8 }, (_, i) => item(`m${i}`)),
    );
    expect(a.text.match(/What to do:/g)).toHaveLength(5);
    expect(a.text).toMatch(/the rest are on the Alerts page/i);
  });
});
