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

const remembered = (choice: string | null) => {
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', { getItem: () => choice, setItem: () => {} });
};

describe("Boot's hello", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    speak.mockClear();
    useNova.setState({ voiceOn: true });
  });

  it('says nothing when the founder muted Nova, though the store started with the voice on', () => {
    remembered('off');
    expect(useNova.getState().voiceOn).toBe(true); // the first paint's default
    sayHello("Good morning! Let's take a look.");
    expect(speak).not.toHaveBeenCalled();
    expect(useNova.getState().voiceOn).toBe(false);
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
