import { describe, expect, it } from 'vitest';
import { StandInModel } from '@stratiq/ai';
import { novaModel } from './model';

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

  it('the tour always uses the stand-in, even with the switch and a key', async () => {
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
