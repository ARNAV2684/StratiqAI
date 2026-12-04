// S12 · The gte-small step: the Fingerprinter that calls the project's `fingerprint` Edge Function. A fake fetch
// only; nothing here reaches the network.
import { describe, expect, it, vi } from 'vitest';
import { FINGERPRINT_DIMS } from './fingerprint';
import { GTE_SMALL_BATCH, gteSmallFingerprinter } from './gte-small';

const KEY = 'fake-key-for-tests';
const URL = 'https://project.example.test';
const print = (seed: number) => Array.from({ length: FINGERPRINT_DIMS }, (_, i) => (i === 0 ? seed : 0));

type Call = { url: string; init: RequestInit; texts: string[] };
function fakeFetch(answer: (texts: string[]) => { status?: number; body?: unknown } = () => ({})) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const texts = (JSON.parse(String(init?.body)) as { texts: string[] }).texts;
    calls.push({ url: String(url), init: init!, texts });
    const a = answer(texts);
    const body = a.body ?? { model: 'gte-small', dims: 384, fingerprints: texts.map((t) => print(t.length)) };
    return new Response(JSON.stringify(body), { status: a.status ?? 200 });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('gteSmallFingerprinter', () => {
  it('posts the texts to the project’s fingerprint function with the key on apikey only', async () => {
    const f = fakeFetch();
    const fp = gteSmallFingerprinter({ supabaseUrl: `${URL}/`, secretKey: KEY, fetch: f.fn });
    expect(fp.model).toBe('gte-small');
    expect(fp.dims).toBe(384);
    const out = await fp.fingerprint(['one', 'three']);
    expect(out.map((v) => v[0])).toEqual([3, 5]);
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0]!.url).toBe(`${URL}/functions/v1/fingerprint`);
    const headers = f.calls[0]!.init.headers as Record<string, string>;
    expect(headers.apikey).toBe(KEY);
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('authorization');
    expect(f.calls[0]!.texts).toEqual(['one', 'three']);
  });

  it('splits more than 32 texts into calls of 32, keeping the order', async () => {
    const f = fakeFetch();
    const texts = Array.from({ length: 70 }, (_, i) => 'x'.repeat(i + 1));
    const out = await gteSmallFingerprinter({ supabaseUrl: URL, secretKey: KEY, fetch: f.fn }).fingerprint(
      texts,
    );
    expect(f.calls.map((c) => c.texts.length)).toEqual([GTE_SMALL_BATCH, GTE_SMALL_BATCH, 6]);
    expect(out.map((v) => v[0])).toEqual(texts.map((t) => t.length));
  });

  it('makes no call for no texts', async () => {
    const f = fakeFetch();
    expect(
      await gteSmallFingerprinter({ supabaseUrl: URL, secretKey: KEY, fetch: f.fn }).fingerprint([]),
    ).toEqual([]);
    expect(f.calls).toEqual([]);
  });

  it('throws on a refusal, a wrong model, a wrong count, a wrong length or a number that isn’t finite', async () => {
    const answers = [
      () => ({ status: 401, body: { error: 'unauthorized' } }),
      () => ({ status: 500, body: { error: 'model_failed' } }),
      (t: string[]) => ({ body: { model: 'other', fingerprints: t.map(() => print(1)) } }),
      () => ({ body: { model: 'gte-small', fingerprints: [] } }),
      (t: string[]) => ({ body: { model: 'gte-small', fingerprints: t.map(() => print(1).slice(1)) } }),
      (t: string[]) => ({
        body: { model: 'gte-small', fingerprints: t.map(() => [Number.NaN, ...print(1).slice(1)]) },
      }),
      () => ({ body: 'not an object' }),
    ];
    for (const answer of answers) {
      const fp = gteSmallFingerprinter({ supabaseUrl: URL, secretKey: KEY, fetch: fakeFetch(answer).fn });
      const error = await fp.fingerprint(['a private sentence']).then(
        () => null,
        (e: Error) => e,
      );
      expect(error).toBeInstanceOf(Error);
      // An error never carries a text or the key.
      expect(error!.message).not.toContain('private');
      expect(error!.message).not.toContain(KEY);
    }
  });

  it('gives up after the timeout', async () => {
    const slow = (async (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as unknown as typeof fetch;
    const fp = gteSmallFingerprinter({ supabaseUrl: URL, secretKey: KEY, fetch: slow, timeoutMs: 20 });
    await expect(fp.fingerprint(['hello'])).rejects.toThrow();
  });

  it('needs the URL and the key', () => {
    expect(() => gteSmallFingerprinter({ supabaseUrl: '', secretKey: KEY })).toThrow();
    expect(() => gteSmallFingerprinter({ supabaseUrl: URL, secretKey: '' })).toThrow();
  });
});
