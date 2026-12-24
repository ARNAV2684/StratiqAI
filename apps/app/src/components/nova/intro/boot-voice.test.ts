// S11.4.1 (found in its test run, 2 Dec 2026) · Boot's hello keeps the founder's mute. The intro has no app
// shell, so Boot applies the remembered choice itself: muted means no `speak`, so no paid voice call.
import { afterEach, describe, expect, it, vi } from 'vitest';

const speak = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@stratiq/ui/nova', async (original) => ({
  ...(await original<typeof import('@stratiq/ui/nova')>()),
  speak,
}));

const { useNova } = await import('@stratiq/ui/nova');
const { sayHello } = await import('./boot');

const remembered = (choice: string | null, nova: string | null = null) => {
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key === 'stratiq-voice' ? choice : nova),
    setItem: () => {},
  });
};

describe("Boot's hello", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    speak.mockClear();
    useNova.setState({ voiceOn: true, novaOn: true });
  });

  it('says nothing when the founder muted Nova, though the store started with the voice on', () => {
    remembered('off');
    expect(useNova.getState().voiceOn).toBe(true); // the first paint's default
    sayHello("Good morning! Let's take a look.");
    expect(speak).not.toHaveBeenCalled();
    expect(useNova.getState().voiceOn).toBe(false);
  });

  it('says nothing when Nova herself was switched off (the review of 23 Dec 2026, item 01)', () => {
    remembered('on', 'off');
    sayHello("Good morning! Let's take a look.");
    expect(speak).not.toHaveBeenCalled();
  });

  it('speaks when the voice is on, or was never chosen', () => {
    for (const choice of ['on', null]) {
      remembered(choice);
      sayHello("Good morning! Let's take a look.");
    }
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenCalledWith("Good morning! Let's take a look.");
  });
});
