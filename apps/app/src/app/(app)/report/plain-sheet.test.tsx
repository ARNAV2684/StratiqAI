// The review of 23 Dec 2026, item 07: "Always use plain white for the Board Report and printed pages."
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { expect, it, vi } from 'vitest';
import { RunProvider } from '@/components/nova/run-context';
import { BoardReport } from './board-report';

vi.mock('next/navigation', () => ({
  usePathname: () => '/report',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

it('draws nothing behind the sheet’s words, whatever the look', () => {
  const page = renderToString(
    <RunProvider run={practiceRun}>
      <BoardReport />
    </RunProvider>,
  );
  const sheet = page.slice(page.indexOf('<article'), page.indexOf('</article>'));
  expect(sheet).toContain('data as of');
  expect(sheet).not.toMatch(/<canvas|plasma/);
});
