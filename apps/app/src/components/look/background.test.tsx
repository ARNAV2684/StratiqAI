// @vitest-environment jsdom
// The review of 23 Dec 2026, item 07: the switch sits beside the light and dark looks, and with it off no moving
// background is drawn, behind the page or inside a card.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LookPicker } from '@/app/(app)/settings/display';

const cloud = vi.hoisted(() => ({ stop: vi.fn(), start: vi.fn() }));
vi.mock('./plasma', () => ({
  // As a browser does: a canvas whose drawing was stopped can't be drawn on again.
  startCloud: (canvas: HTMLCanvasElement) => {
    if (canvas.dataset.lost) return null;
    cloud.start(canvas);
    return { stop: () => (cloud.stop(), (canvas.dataset.lost = '1')), redraw: () => {} };
  },
}));
const { Sky } = await import('./sky');
const { Smoke } = await import('./smoke');

beforeEach(() => {
  vi.useFakeTimers();
  cloud.start.mockClear();
  cloud.stop.mockClear();
  delete document.documentElement.dataset.graphics;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete document.documentElement.dataset.graphics;
});

const Page = () => (
  <>
    <Sky />
    <Smoke />
    <LookPicker />
  </>
);
const graphics = () => screen.getByRole('switch', { name: 'Background graphics' });
const settle = () => act(() => void vi.advanceTimersByTime(1_000));

it('is on to start with; off stops both backgrounds, on starts them again', () => {
  render(<Page />);
  settle();
  expect(graphics().getAttribute('aria-checked')).toBe('true');
  expect(cloud.start).toHaveBeenCalledTimes(2);

  act(() => void fireEvent.click(graphics()));
  settle();
  expect(graphics().getAttribute('aria-checked')).toBe('false');
  expect(document.documentElement.dataset.graphics).toBe('off');
  expect(cloud.stop).toHaveBeenCalledTimes(2);
  expect(cloud.start).toHaveBeenCalledTimes(2);

  act(() => void fireEvent.click(graphics()));
  settle();
  expect(cloud.start).toHaveBeenCalledTimes(4);
});

it('a page opened with them remembered as off never draws one', () => {
  document.documentElement.dataset.graphics = 'off';
  render(<Page />);
  settle();
  expect(graphics().getAttribute('aria-checked')).toBe('false');
  expect(cloud.start).not.toHaveBeenCalled();
});
