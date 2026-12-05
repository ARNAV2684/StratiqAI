import { afterEach, describe, expect, it, vi } from 'vitest';
import { hush, readingMs, speak } from './voice';

/**
 * Nova speaks only in the ElevenLabs voice (Arnav, 5 Dec 2026: "I don't want any other voice of Nova anywhere
 * in the app"). With no clip for a line, she stays silent and the line stays up long enough to read.
 */
describe('Nova never falls back to the browser voice', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('with no ElevenLabs clip, nothing is spoken and the line is held for its reading time', async () => {
    vi.useFakeTimers();
    const said = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak: said, cancel: vi.fn(), getVoices: () => [] });
    vi.stubGlobal('SpeechSynthesisUtterance', vi.fn());
    // No recordings, and the voice route answers 204 (no key, or the tour's monthly cap reached).
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.includes('manifest') ? new Response('[]') : new Response(null, { status: 204 }),
      ),
    );
    const line = 'Your money lasts more than 24 months.';
    let done = false;
    void speak(line).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(readingMs(line) - 50);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
    expect(said).not.toHaveBeenCalled();
  });

  it('hush ends a silent line at once', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    let done = false;
    void speak('Another line Nova has no clip for.').then(() => (done = true));
    await vi.advanceTimersByTimeAsync(10);
    hush();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
  });

  it('a line the browser holds back (no click yet) plays at the first click, not in another voice', async () => {
    const plays: string[] = [];
    let blocked = true;
    class FakeAudio {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public src: string) {}
      play() {
        plays.push(this.src);
        if (blocked)
          return Promise.reject(Object.assign(new Error('no click yet'), { name: 'NotAllowedError' }));
        return Promise.resolve();
      }
      pause() {}
    }
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:nova-line' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('mp3', { status: 200 })),
    );
    void speak('Good morning! I read the books overnight.');
    await vi.waitFor(() => expect(plays).toHaveLength(1));
    blocked = false;
    window.dispatchEvent(new Event('pointerdown'));
    await vi.waitFor(() => expect(plays).toHaveLength(2));
    hush();
  });
});
