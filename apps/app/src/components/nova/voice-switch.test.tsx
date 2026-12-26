// @vitest-environment jsdom
// The review of 23 Dec 2026, item 01: with Nova off, the Voice switch in the header is off and can't be pressed.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { practiceRun } from '@stratiq/mock-run';
import { useNova } from '@stratiq/ui/nova';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NovaShell } from './nova-shell';
import { RunProvider } from './run-context';

vi.mock('next/navigation', () => ({
  usePathname: () => '/settings',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/look/sky', () => ({ Sky: () => null }));

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    'matchMedia',
    () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }) as never,
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useNova.setState({ novaOn: true, voiceOn: true });
});

it('goes off with Nova, says why, and comes back with her', () => {
  render(
    <RunProvider run={practiceRun}>
      <NovaShell company="Fernhollow" founder="Ada" isTestCompany>
        <p>page</p>
      </NovaShell>
    </RunProvider>,
  );
  const voice = () => screen.getByRole('switch', { name: 'Nova’s voice' }) as HTMLButtonElement;
  const nova = screen.getByRole('switch', { name: 'Nova' });
  expect(voice().getAttribute('aria-checked')).toBe('true');

  act(() => void fireEvent.click(nova));
  expect(voice().getAttribute('aria-checked')).toBe('false');
  expect(voice().disabled).toBe(true);
  expect(voice().title).toBe('Turn Nova on to use the voice.');
  act(() => void fireEvent.click(voice()));
  expect(voice().getAttribute('aria-checked')).toBe('false');

  act(() => void fireEvent.click(nova));
  expect(voice().getAttribute('aria-checked')).toBe('true');
  expect(voice().disabled).toBe(false);
});
