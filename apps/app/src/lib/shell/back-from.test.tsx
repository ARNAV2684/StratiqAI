// Polish item 14 (Anshuman, 4 Dec 2026): every drill-down gets a way back to the previous page.
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { MENU_PAGES } from '@/components/nova/nova-shell';
import { BackLink } from '@/components/nova/shell/back-link';
import { HomeCardView } from '@/components/nova/home/home-card';
import { RunProvider } from '@/components/nova/run-context';
import { homeCards } from '@/lib/home/cards';
import { DEFAULT_VIEW } from '@/lib/shell/date-range';
import { backTarget, pageSlug, withBack } from './back-from';

const nav = vi.hoisted(() => ({ path: '/command', query: '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(nav.query),
}));

const at = (path: string, query = '') => Object.assign(nav, { path, query });

describe('a way back from a drill-down (polish item 14)', () => {
  it('a link remembers the page it came from, in the app and in the tour', () => {
    expect(pageSlug('/design/app/command')).toBe('command');
    expect(withBack('/forecast', '/command')).toBe('/forecast?back=command');
    expect(withBack('/design/app/forecast?range=6m', '/design/app/command')).toBe(
      '/design/app/forecast?range=6m&back=command',
    );
  });

  it('only the app’s own menu pages are a way back, and never the page itself', () => {
    const q = (s: string) => new URLSearchParams(s);
    expect(backTarget(q('back=command'), MENU_PAGES, '/forecast')).toEqual({
      to: '/command',
      label: 'Command Center',
    });
    expect(backTarget(q(''), MENU_PAGES, '/forecast')).toBeNull();
    expect(backTarget(q('back=forecast'), MENU_PAGES, '/forecast')).toBeNull();
    expect(backTarget(q('back=evil.com'), MENU_PAGES, '/forecast')).toBeNull();
  });

  it('a card’s "More details" opens its page with "Back to Command Center" on it', () => {
    at('/design/app/command');
    const card = homeCards(practiceRun, DEFAULT_VIEW).find((c) => c.more);
    expect(card).toBeDefined();
    const html = renderToString(
      <RunProvider run={practiceRun}>
        <HomeCardView card={card!} />
      </RunProvider>,
    );
    expect(html).toContain('back=command');

    at('/design/app/forecast', 'back=command&range=6m');
    const back = renderToString(<BackLink pages={MENU_PAGES} />);
    expect(back).toContain('Back to <!-- -->Command Center');
    expect(back).toContain('range=6m');

    at('/design/app/forecast', 'range=6m');
    expect(renderToString(<BackLink pages={MENU_PAGES} />)).toBe('');
  });
});
