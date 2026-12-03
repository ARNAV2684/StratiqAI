/**
 * S12.3.2 · Meaning fingerprints for memories (ADR-0025, docs/ai/memory-model.md).
 *
 * Arnav chose (3 Dec 2026, after the S12.3.1 test) "gte-small (Recommended)", run "Inside the database's
 * functions (Recommended)": a small Supabase Edge Function makes the real fingerprints (chunk B or C, its
 * deploy on his own yes). Memory code depends only on `Fingerprinter`, never on a provider, so the helper
 * can be swapped; a swap means fingerprinting every stored memory again.
 *
 * `standInFingerprinter` is for tests and CI: no model, no network. It spreads a text's words over the 384
 * slots, so the same words always give the same fingerprint. It finds shared words, not meaning: recall
 * QUALITY is measured by the notebook test (ADR-0025), not by CI.
 */

/** gte-small's fingerprint length; the database's column is `vector(384)`. */
export const FINGERPRINT_DIMS = 384;

export interface Fingerprinter {
  /** Which helper made the fingerprints (stored memories and questions must use the same one). */
  readonly model: string;
  readonly dims: number;
  /** One unit-length fingerprint per text, in order. */
  fingerprint(texts: readonly string[]): Promise<number[][]>;
}

export const STAND_IN_FINGERPRINT_MODEL = 'stand-in-words-v1';

// FNV-1a, 32-bit: a small, stable hash for spreading words over the slots.
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** The words of a text, lower-cased, with a plural "s" trimmed so "hires" meets "hire". */
export function standInWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9$%]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

/** Scales a fingerprint to unit length; a text with no words points along the first slot. */
export function normalise(v: number[]): number[] {
  const len = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  if (len === 0) return v.map((_, i) => (i === 0 ? 1 : 0));
  return v.map((x) => x / len);
}

/** Cosine similarity of two unit-length fingerprints. */
export function similarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new Error('fingerprints of different lengths');
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}

export function standInFingerprinter(): Fingerprinter {
  return {
    model: STAND_IN_FINGERPRINT_MODEL,
    dims: FINGERPRINT_DIMS,
    async fingerprint(texts) {
      return texts.map((text) => {
        const v = new Array<number>(FINGERPRINT_DIMS).fill(0);
        for (const word of standInWords(text)) {
          const h = fnv1a(word);
          v[h % FINGERPRINT_DIMS]! += h & 0x80000000 ? -1 : 1;
        }
        return normalise(v);
      });
    },
  };
}
