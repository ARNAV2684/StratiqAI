import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Testing Library cleans up by itself only when test globals are on. They are off here.
afterEach(() => cleanup());

// jsdom has no ResizeObserver; Radix primitives ask for one.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver =
    ResizeObserverStub;
}
