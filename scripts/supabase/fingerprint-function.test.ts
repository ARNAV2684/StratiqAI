// S12 · The gte-small step: the `fingerprint` Edge Function's logic (supabase/functions/fingerprint/handler.ts),
// with a fake model session. Who may call (our servers' secret key on `apikey`, failing closed), what it takes
// and what it gives back. The real model runs only in the cloud, after Arnav's yes.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DIMS,
  MAX_BODY_BYTES,
  MAX_CHARS,
  MAX_TEXTS,
  handle,
  keysFrom,
  sameKey,
  type EmbeddingSession,
  type HandlerDeps,
} from '../../supabase/functions/fingerprint/handler.ts';

const KEY = 'fake-key-one-for-tests';
const KEYS = JSON.stringify({ default: KEY, other: 'fake-key-two-for-tests' });

/** A unit vector whose first slot says which text it came from (its length), so order can be checked. */
const unit = (seed: number) => {
  const v = new Array<number>(DIMS).fill(0);
  v[0] = seed;
  v[1] = Math.sqrt(Math.max(0, 1 - seed * seed));
  return v;
};
const session = (out?: (text: string) => unknown): EmbeddingSession & { calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    async run(text) {
      calls.push(text);
      return out ? out(text) : new Float32Array(unit(text.length / 10_000));
    },
  };
};
const deps = (over: Partial<HandlerDeps> = {}): HandlerDeps => ({
  session: session(),
  secretKeys: () => KEYS,
  ...over,
});
const post = (body: unknown, headers: Record<string, string> = { apikey: KEY }) =>
  new Request('https://example.test/functions/v1/fingerprint', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

afterEach(() => vi.restoreAllMocks());

describe('who may call', () => {
  it('fails closed: with SUPABASE_SECRET_KEYS unset, empty, not JSON or holding no keys, every call is refused', async () => {
    for (const raw of [undefined, '', '   ', 'not json', '[]', '{}', '{"default":""}', 'null']) {
      const s = session();
      const res = await handle(post({ texts: ['hello'] }), deps({ session: s, secretKeys: () => raw }));
      expect([401, 500], String(raw)).toContain(res.status);
      expect(res.status, String(raw)).not.toBe(200);
      expect(s.calls).toEqual([]);
    }
    expect(keysFrom(undefined)).toEqual([]);
  });

  it('refuses no key, a wrong key, and a key sent only as a Bearer token', async () => {
    for (const headers of [
      {},
      { apikey: '' },
      { apikey: 'fake-key-wrong' },
      { apikey: `${KEY}x` },
      { Authorization: `Bearer ${KEY}` },
    ]) {
      const s = session();
      const res = await handle(post({ texts: ['hello'] }, headers), deps({ session: s }));
      expect(res.status, JSON.stringify(Object.keys(headers))).toBe(401);
      expect(await res.json()).toEqual({ error: 'unauthorized' });
      expect(s.calls).toEqual([]);
    }
  });

  it('accepts any of the project’s secret keys on apikey', async () => {
    for (const key of [KEY, 'fake-key-two-for-tests'])
      expect((await handle(post({ texts: ['hello'] }, { apikey: key }), deps())).status).toBe(200);
  });

  it('compares keys exactly', () => {
    expect(sameKey(KEY, KEY)).toBe(true);
    expect(sameKey(KEY.slice(0, -1), KEY)).toBe(false);
    expect(sameKey('', KEY)).toBe(false);
  });

  it('answers only POST', async () => {
    const res = await handle(
      new Request('https://example.test/fingerprint', { headers: { apikey: KEY } }),
      deps(),
    );
    expect(res.status).toBe(405);
  });
});

describe('what it takes', () => {
  it('refuses a body that isn’t 1 to 32 non-blank strings', async () => {
    for (const body of [
      'not json',
      {},
      { texts: [] },
      { texts: 'hello' },
      { texts: ['hello', ''] },
      { texts: ['  '] },
      { texts: [3] },
      { texts: new Array(MAX_TEXTS + 1).fill('hello') },
    ]) {
      const res = await handle(post(body), deps());
      expect(res.status, JSON.stringify(body).slice(0, 40)).toBe(400);
    }
  });

  it('refuses a body over 64 KB', async () => {
    const res = await handle(post({ texts: ['a'.repeat(MAX_BODY_BYTES)] }), deps());
    expect(res.status).toBe(413);
  });

  it('trims each text and cuts it to 2,000 characters before the model reads it', async () => {
    const s = session();
    await handle(post({ texts: ['  hello  ', 'b'.repeat(MAX_CHARS + 500)] }), deps({ session: s }));
    expect(s.calls).toEqual(['hello', 'b'.repeat(MAX_CHARS)]);
  });
});

describe('what it gives back', () => {
  it('one 384-number fingerprint per text, in order, named gte-small', async () => {
    const texts = ['one', 'three', 'eleven words'];
    const res = await handle(post({ texts }), deps());
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    const body = (await res.json()) as { model: string; dims: number; fingerprints: number[][] };
    expect(body.model).toBe('gte-small');
    expect(body.dims).toBe(384);
    expect(body.fingerprints.map((f) => f.length)).toEqual([384, 384, 384]);
    expect(body.fingerprints.map((f) => Math.round(f[0]! * 10_000))).toEqual(texts.map((t) => t.length));
  });

  it('fails when the model gives the wrong length, a non-number, or throws', async () => {
    for (const out of [
      () => new Float32Array(383),
      () => [...unit(0.1).slice(0, 383), Number.NaN],
      () => 'nope',
      () => {
        throw new Error('model down');
      },
    ]) {
      const res = await handle(post({ texts: ['hello'] }), deps({ session: session(out) }));
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: 'model_failed' });
    }
  });

  it('never logs: not a text, a fingerprint or a key', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    await handle(post({ texts: ['a private sentence'] }), deps());
    await handle(post({ texts: ['a private sentence'] }, { apikey: 'wrong' }), deps());
    await handle(post({ texts: ['x'] }), deps({ session: session(() => 'nope') }));
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
