// S9 chunk B · "Hide numbers" is remembered (Arnav, 30 Nov 2026: "Eye button, remembered": it stays on
// next time on the same computer). The page-by-page check that no number escapes the blur is in
// `app/(app)/numbers-hidden.test.tsx`.
import { afterEach, describe, expect, it } from 'vitest';
import { HIDE_COOKIE, hiddenFrom, setNumbersHidden } from './hide-numbers';

const realDocument = globalThis.document;
afterEach(() => {
  globalThis.document = realDocument;
});

/** A stand-in for the browser page: the <html> element's data attributes and the cookie jar. */
function fakePage() {
  const page = { documentElement: { dataset: {} as Record<string, string | undefined> }, cookie: '' };
  globalThis.document = page as unknown as Document;
  return page;
}

describe('"Hide numbers" is remembered on this computer', () => {
  it('starts off: numbers show unless the computer remembers otherwise', () => {
    expect(hiddenFrom(undefined)).toBe(false);
    expect(hiddenFrom('0')).toBe(false);
    expect(hiddenFrom('1')).toBe(true);
  });

  it('turning it on hides numbers at once and remembers it for a year', () => {
    const page = fakePage();
    setNumbersHidden(true);
    expect(page.documentElement.dataset.hideNumbers).toBe('');
    expect(page.cookie).toBe(`${HIDE_COOKIE}=1; path=/; max-age=31536000; samesite=lax`);
  });

  it('turning it off shows numbers again and remembers that too', () => {
    const page = fakePage();
    page.documentElement.dataset.hideNumbers = '';
    setNumbersHidden(false);
    expect(page.documentElement.dataset.hideNumbers).toBeUndefined();
    expect(page.cookie).toBe(`${HIDE_COOKIE}=0; path=/; max-age=31536000; samesite=lax`);
  });
});
