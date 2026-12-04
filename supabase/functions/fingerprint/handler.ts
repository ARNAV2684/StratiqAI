/**
 * S12 · The gte-small step (ADR-0025): the `fingerprint` Edge Function's whole logic, in plain TypeScript so
 * it runs under Deno (index.ts) and under vitest (scripts/supabase/fingerprint-function.test.ts) alike. No Deno or
 * Supabase globals here: the model session and the project's secret keys are handed in.
 *
 * `POST { "texts": ["…", …] }` → `{ "model": "gte-small", "dims": 384, "fingerprints": [[…384 numbers], …] }`,
 * one unit-length fingerprint per text, in order.
 *
 * Who may call: our own servers only, with a project secret key (`sb_secret_…`) on the `apikey` header. Those
 * keys are not JWTs, so the platform's `verify_jwt` can't check them (it is off for this function in
 * supabase/config.toml); this file checks the key against every value of `SUPABASE_SECRET_KEYS`, in constant
 * time. It fails closed: with no keys configured, every call is refused. A key on `Authorization` is never
 * looked at. There are no CORS headers, so a browser can't call it.
 *
 * It never logs: not a text, a fingerprint or a key. Errors carry only a short reason.
 */

export const MODEL = 'gte-small';
export const DIMS = 384;
/** At most this many texts in one call. */
export const MAX_TEXTS = 32;
/** Each text is cut to this many characters (a memory's words are at most 1,000; gte-small reads 512 tokens). */
export const MAX_CHARS = 2000;
/** The request body's limit, in bytes. */
export const MAX_BODY_BYTES = 64 * 1024;

/** The runtime's gte-small session (`Supabase.ai.Session('gte-small')`). */
export interface EmbeddingSession {
  run(text: string, options: { mean_pool: boolean; normalize: boolean }): Promise<unknown>;
}

export interface HandlerDeps {
  session: EmbeddingSession;
  /** The raw `SUPABASE_SECRET_KEYS` value: a JSON object of the project's secret keys by name. */
  secretKeys: () => string | undefined;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
const refuse = (status: number, error: string) => json(status, { error });

/** The project's secret keys; none when the variable is missing, empty or not a JSON object of strings. */
export function keysFrom(raw: string | undefined): string[] {
  if (!raw || raw.trim() === '') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    return Object.values(parsed).filter((v): v is string => typeof v === 'string' && v.length > 0);
  } catch {
    return [];
  }
}

/** Equal strings, compared in time that depends only on their lengths. */
export function sameKey(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/** The texts asked for, trimmed and cut to `MAX_CHARS`; null when the body isn't 1 to 32 non-blank strings. */
export function textsFrom(body: unknown): string[] | null {
  if (!body || typeof body !== 'object' || !('texts' in body)) return null;
  const texts = (body as { texts: unknown }).texts;
  if (!Array.isArray(texts) || texts.length === 0 || texts.length > MAX_TEXTS) return null;
  const out: string[] = [];
  for (const t of texts) {
    if (typeof t !== 'string' || t.trim() === '') return null;
    out.push(t.trim().slice(0, MAX_CHARS));
  }
  return out;
}

/** The model's output as a fingerprint: 384 finite numbers, or null. */
function fingerprintOf(output: unknown): number[] | null {
  if (!output || typeof output !== 'object' || !('length' in output)) return null;
  const v = Array.from(output as ArrayLike<unknown>);
  if (v.length !== DIMS || !v.every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
  return v as number[];
}

export async function handle(req: Request, deps: HandlerDeps): Promise<Response> {
  if (req.method !== 'POST') return refuse(405, 'method_not_allowed');

  // Fail closed: no configured key means no caller can pass.
  const keys = keysFrom(deps.secretKeys());
  if (keys.length === 0) return refuse(500, 'not_configured');
  const given = req.headers.get('apikey') ?? '';
  let allowed = false;
  for (const key of keys) if (sameKey(given, key)) allowed = true;
  if (!given || !allowed) return refuse(401, 'unauthorized');

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) return refuse(413, 'too_large');
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return refuse(413, 'too_large');

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400, 'bad_request');
  }
  const texts = textsFrom(body);
  if (!texts) return refuse(400, 'bad_request');

  const fingerprints: number[][] = [];
  try {
    for (const text of texts) {
      const fp = fingerprintOf(await deps.session.run(text, { mean_pool: true, normalize: true }));
      if (!fp) return refuse(500, 'model_failed');
      fingerprints.push(fp);
    }
  } catch {
    return refuse(500, 'model_failed');
  }
  return json(200, { model: MODEL, dims: DIMS, fingerprints });
}
