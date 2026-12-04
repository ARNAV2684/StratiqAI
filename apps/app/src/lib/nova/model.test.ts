import { beforeEach, describe, expect, it } from 'vitest';
import { StandInModel, type ModelClient, type ModelEvent, type ModelRequest } from '@stratiq/ai';
import { novaModel, practiceCapMicroUsd, practiceModel, practiceSpend } from './model';

// Never a real key: a made-up string that only has to be non-empty. No model is called here.
const FAKE = 'not-a-real-key';

describe('which model answers (no paid call without the switch)', () => {
  it('uses the free stand-in with no key, or a key alone', async () => {
    expect(await novaModel({})).toBeInstanceOf(StandInModel);
    expect(await novaModel({ ANTHROPIC_API_KEY: FAKE })).toBeInstanceOf(StandInModel);
    expect(await novaModel({ NOVA_LIVE_MODEL: '1' })).toBeInstanceOf(StandInModel);
  });

  // The settings reader trims spaces first (`env.ts`), so "1" here is the file's `NOVA_LIVE_MODEL=1`.
  it('anything other than "1" is the stand-in, even with a key', async () => {
    for (const NOVA_LIVE_MODEL of [undefined, '', '0', 'true', 'yes', 'on', '01', 'TRUE', '2', 'l'])
      expect(await novaModel({ ANTHROPIC_API_KEY: FAKE, NOVA_LIVE_MODEL })).toBeInstanceOf(StandInModel);
  });

  it('the tour uses the stand-in with the switch and a key, unless its own switch is on too', async () => {
    expect(await novaModel({ ANTHROPIC_API_KEY: FAKE, NOVA_LIVE_MODEL: '1' }, true)).toBeInstanceOf(
      StandInModel,
    );
  });

  it('only the key and the switch together pick Claude', async () => {
    const m = await novaModel({ ANTHROPIC_API_KEY: FAKE, NOVA_LIVE_MODEL: '1' });
    expect(m).not.toBeInstanceOf(StandInModel);
    expect(m.standIn).toBe(false);
  });
});

// Polish item 13 (Arnav, 4 Dec 2026: "Sample company + cap (Recommended)").
describe('the sample-company tour on real Claude, capped', () => {
  const on = { ANTHROPIC_API_KEY: FAKE, NOVA_LIVE_MODEL: '1', NOVA_PRACTICE_LIVE: '1' };
  beforeEach(() => practiceSpend.reset());

  it('needs both switches and a key', async () => {
    expect(await novaModel({ ...on, NOVA_LIVE_MODEL: undefined }, true)).toBeInstanceOf(StandInModel);
    expect(await novaModel({ ...on, NOVA_PRACTICE_LIVE: 'yes' }, true)).toBeInstanceOf(StandInModel);
    expect(await novaModel({ ...on, ANTHROPIC_API_KEY: undefined }, true)).toBeInstanceOf(StandInModel);
    expect((await novaModel(on, true)).standIn).toBe(false);
    expect(
      (await novaModel({ ...on, ANTHROPIC_API_KEY: undefined, NOVA_PRACTICE_ANTHROPIC_API_KEY: FAKE }, true))
        .standIn,
    ).toBe(false);
  });

  it('the cap is $25 a month unless set, and the stand-in answers once it is reached', async () => {
    expect(practiceCapMicroUsd(undefined)).toBe(25_000_000);
    expect(practiceCapMicroUsd('abc')).toBe(25_000_000);
    expect(practiceCapMicroUsd('10')).toBe(10_000_000);
    practiceSpend.add(new Date(), 24_999_999);
    expect((await novaModel(on, true)).standIn).toBe(false);
    practiceSpend.add(new Date(), 1);
    expect(await novaModel(on, true)).toBeInstanceOf(StandInModel);
    // A member's own company is not held by the tour's cap.
    expect((await novaModel({ ANTHROPIC_API_KEY: FAKE, NOVA_LIVE_MODEL: '1' })).standIn).toBe(false);
  });

  const request: ModelRequest = {
    purpose: 'answer',
    system: '',
    messages: [],
    tools: [],
    maxOutputTokens: 100,
  };
  const events = async (m: ModelClient) => {
    const out: ModelEvent[] = [];
    for await (const e of m.stream(request)) out.push(e);
    return out;
  };
  const standIn = (text: string): ModelClient => ({
    id: 'stand-in',
    standIn: true,
    async *stream() {
      yield { type: 'text_delta', text };
    },
  });

  it('counts what each step cost', async () => {
    const claude: ModelClient = {
      id: 'claude',
      standIn: false,
      async *stream() {
        yield {
          type: 'done',
          stop: 'end',
          usage: { inputTokens: 1_000, outputTokens: 1_000 },
          providerContent: [],
        };
      },
    };
    await events(practiceModel(claude, standIn('x')));
    // Sonnet 5.5: 1,000 × $2 + 1,000 × $10 per million = $0.012.
    expect(practiceSpend.spentThisMonth(new Date())).toBe(12_000);
  });

  it('a step Claude cannot start is answered by the stand-in; one already under way is not', async () => {
    const refused: ModelClient = {
      id: 'claude',
      standIn: false,
      async *stream() {
        throw new Error('the monthly limit is reached');
      },
    };
    expect(await events(practiceModel(refused, standIn('from the stand-in')))).toEqual([
      { type: 'text_delta', text: 'from the stand-in' },
    ]);
    const cut: ModelClient = {
      id: 'claude',
      standIn: false,
      async *stream() {
        yield { type: 'text_delta', text: 'Your cash' };
        throw new Error('connection lost');
      },
    };
    await expect(events(practiceModel(cut, standIn('x')))).rejects.toThrow('connection lost');
  });
});
