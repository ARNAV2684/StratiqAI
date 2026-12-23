// Polish, 5 Dec 2026 (Arnav: "Yes, with a monthly cap (Recommended)", then "Go"): who hears the ElevenLabs
// voice. ElevenLabs is never called here: `fetch` is a fake, and the key is a made-up string.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  settings: {} as Record<string, string | undefined>,
  getSession: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock('@/env', () => ({ env: () => mocks.settings }));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/rate-limit', () => ({
  limiter: () => ({ check: async () => ({ allowed: true, retryAfterSeconds: 0 }) }),
}));
vi.stubGlobal('fetch', mocks.fetch);

const { POST } = await import('./route');
const { practiceVoiceCap, practiceVoiceUse } = await import('@/lib/nova/voice-cap');

const KEYS = { ELEVENLABS_API_KEY: 'not-a-real-key', ELEVENLABS_VOICE_ID: 'voice' };
let n = 0;
/** A new line each time, so the route's memory of lines already said never answers for it. */
const line = (length = 40) => `${++n} `.padEnd(length, 'a');
const say = (text: string) =>
  POST(new Request('http://localhost/api/nova/voice', { method: 'POST', body: JSON.stringify({ text }) }));

beforeEach(() => {
  practiceVoiceUse.reset();
  mocks.settings = { ...KEYS };
  mocks.getSession.mockReset().mockResolvedValue(null);
  mocks.fetch
    .mockReset()
    .mockImplementation(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
});

describe('what one spoken line sends to ElevenLabs (SEC5.B; docs/security/ai-data-flow.md)', () => {
  it('the line’s words, the voice and its setting: nothing about who asked', async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: 'user-7f3a', email: 'founder@example.com' },
      membership: { company_id: 'company-7f3a', company: { name: 'Acme Inc' } },
    });
    const text = line();
    await say(text);
    const [url, init] = mocks.fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.elevenlabs.io/v1/text-to-speech/voice?output_format=mp3_44100_128');
    expect(JSON.parse(String(init.body))).toEqual({
      text,
      model_id: 'eleven_v4',
      voice_settings: { stability: 0.5 },
    });
    expect(Object.keys(init.headers as object).sort()).toEqual(['Accept', 'Content-Type', 'xi-api-key']);
  });
});

describe('the sample-company tour hears ElevenLabs only when switched on, and under its cap', () => {
  it('a signed-in person always gets the voice', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: 'u' } });
    expect((await say(line())).status).toBe(200);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(practiceVoiceUse.usedThisMonth(new Date())).toBe(0);
  });

  it('the tour, switched off: 204 and the browser’s voice, nothing sent', async () => {
    for (const NOVA_PRACTICE_VOICE of [undefined, '', '0', 'true', 'yes'])
      expect((await say(line())).status, String(NOVA_PRACTICE_VOICE)).toBe(204);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('the tour, switched on: the voice until the month’s characters reach the cap', async () => {
    mocks.settings = { ...KEYS, NOVA_PRACTICE_VOICE: '1', NOVA_PRACTICE_VOICE_MONTHLY_CHARS: '100' };
    expect((await say(line(60))).status).toBe(200);
    expect(practiceVoiceUse.usedThisMonth(new Date())).toBe(60);
    expect((await say(line(50))).status).toBe(204); // 60 + 50 would pass 100
    expect((await say(line(40))).status).toBe(200); // exactly 100
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it('a line ElevenLabs doesn’t answer is not counted', async () => {
    mocks.settings = { ...KEYS, NOVA_PRACTICE_VOICE: '1' };
    mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect((await say(line())).status).toBe(502);
    mocks.fetch.mockRejectedValueOnce(new Error('offline'));
    expect((await say(line())).status).toBe(502);
    expect(practiceVoiceUse.usedThisMonth(new Date())).toBe(0);
  });

  it('a line already said is free for anyone, even past the cap', async () => {
    mocks.settings = { ...KEYS, NOVA_PRACTICE_VOICE: '1', NOVA_PRACTICE_VOICE_MONTHLY_CHARS: '40' };
    const text = line(40);
    expect((await say(text)).status).toBe(200);
    expect((await say(text)).status).toBe(200);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it('the cap is 50,000 characters unless set', () => {
    expect(practiceVoiceCap(undefined)).toBe(50_000);
    expect(practiceVoiceCap('abc')).toBe(50_000);
    expect(practiceVoiceCap('-5')).toBe(50_000);
    expect(practiceVoiceCap('8000')).toBe(8_000);
  });

  it('without the keys, nobody gets ElevenLabs', async () => {
    mocks.settings = {};
    mocks.getSession.mockResolvedValue({ user: { id: 'u' } });
    expect((await say(line())).status).toBe(204);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
