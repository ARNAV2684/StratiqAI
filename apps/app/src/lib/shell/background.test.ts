// The review of 23 Dec 2026, item 07: "Add a Background graphics on/off switch … Remember each user's choice."
import { afterEach, describe, expect, it } from 'vitest';
import { GRAPHICS_COOKIE, graphicsFrom, setGraphics } from './background';

const realDocument = globalThis.document;
afterEach(() => {
  globalThis.document = realDocument;
});
function fakePage() {
  const page = { documentElement: { dataset: {} as Record<string, string | undefined> }, cookie: '' };
  globalThis.document = page as unknown as Document;
  return page;
}

describe('Background graphics are remembered', () => {
  it('start on, and only a remembered "off" turns them off', () => {
    expect(graphicsFrom(undefined)).toBe(true);
    expect(graphicsFrom('anything')).toBe(true);
    expect(graphicsFrom('off')).toBe(false);
  });

  it('off marks the page at once and is remembered for a year; on takes the mark away', () => {
    const page = fakePage();
    setGraphics(false);
    expect(page.documentElement.dataset.graphics).toBe('off');
    expect(page.cookie).toBe(`${GRAPHICS_COOKIE}=off; path=/; max-age=31536000; samesite=lax`);
    setGraphics(true);
    expect(page.documentElement.dataset.graphics).toBeUndefined();
    expect(page.cookie).toBe(`${GRAPHICS_COOKIE}=on; path=/; max-age=31536000; samesite=lax`);
  });
});
