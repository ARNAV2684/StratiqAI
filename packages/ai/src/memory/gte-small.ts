/**
 * S12 · The gte-small step (ADR-0025): real meaning fingerprints, made by the project's own `fingerprint` Edge
 * Function (supabase/functions/fingerprint), where Supabase runs gte-small built in. Founder text goes to no new
 * company: it stays with Supabase, which already stores every memory.
 *
 * Server only: it sends the project's secret key (`sb_secret_…`) on the `apikey` header, never on
 * `Authorization`. Used only when the app's switch `NOVA_FINGERPRINTER` is `gte-small`; the stand-in stays the
 * default everywhere else (CI, tests, local).
 *
 * Anything unexpected (a refusal, a timeout, a wrong count or length, a number that isn't finite) throws, and
 * recall then falls back to the stand-in for the whole question. An error never carries a text or the key.
 */
import { FINGERPRINT_DIMS, type Fingerprinter } from './fingerprint';

export const GTE_SMALL_MODEL = 'gte-small';
/** The function takes at most this many texts a call. */
export const GTE_SMALL_BATCH = 32;
/** How long one fingerprinting may take, all calls together, before recall falls back to the stand-in. */
export const GTE_SMALL_TIMEOUT_MS = 2500;
export const FINGERPRINT_FUNCTION_PATH = '/functions/v1/fingerprint';

export interface GteSmallOptions {
  /** The project's URL (`NEXT_PUBLIC_SUPABASE_URL`). */
  supabaseUrl: string;
  /** The project's secret key (`SUPABASE_SECRET_KEY`), server only. */
  secretKey: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

function checked(body: unknown, count: number): number[][] {
  const b = body as { model?: unknown; fingerprints?: unknown } | null;
  if (!b || b.model !== GTE_SMALL_MODEL || !Array.isArray(b.fingerprints) || b.fingerprints.length !== count)
    throw new Error('the fingerprint function gave an unexpected answer');
  return b.fingerprints.map((f: unknown) => {
    if (
      !Array.isArray(f) ||
      f.length !== FINGERPRINT_DIMS ||
      !f.every((x) => typeof x === 'number' && Number.isFinite(x))
    )
      throw new Error('the fingerprint function gave a fingerprint of the wrong shape');
    return f as number[];
  });
}

export function gteSmallFingerprinter(options: GteSmallOptions): Fingerprinter {
  if (!options.supabaseUrl || !options.secretKey)
    throw new Error('gte-small needs the project URL and its secret key');
  const url = `${options.supabaseUrl.replace(/\/+$/, '')}${FINGERPRINT_FUNCTION_PATH}`;
  const send = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? GTE_SMALL_TIMEOUT_MS;
  return {
    model: GTE_SMALL_MODEL,
    dims: FINGERPRINT_DIMS,
    async fingerprint(texts) {
      if (texts.length === 0) return [];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const out: number[][] = [];
        for (let i = 0; i < texts.length; i += GTE_SMALL_BATCH) {
          const batch = texts.slice(i, i + GTE_SMALL_BATCH);
          const res = await send(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: options.secretKey },
            body: JSON.stringify({ texts: batch }),
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(`the fingerprint function answered ${res.status}`);
          out.push(...checked(await res.json(), batch.length));
        }
        return out;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
