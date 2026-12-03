// S9.5.1 · Every link in the side menu opens a page. The menu builds each link from the base of the place it
// sits in (`RunProvider`'s `base`): the signed-in app ('' → `/settings`), the practice tour (`/design/app`) and
// the real-run preview (`/design/real-run`). On 3 Dec 2026 the tour's "Settings" opened "page not found"
// (`/design/app/settings`, found by w3-s9-phone-fix): the tour's list of screens had no `settings`. This test
// checks every menu page in all three places, so a new menu item can't ship without its page.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { generateStaticParams as previewScreens } from '@/app/design/real-run/[screen]/page';
import PracticeScreen, { generateStaticParams as tourScreens } from '@/app/design/app/[screen]/page';
import { MENU_PAGES } from './nova-shell';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('page not found');
  },
  usePathname: () => '/design/app/settings',
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const slugs = (params: { screen: string }[]) => params.map((p) => p.screen);
const slug = (to: string) => to.slice(1);

describe('every side-menu link opens a page', () => {
  it('lists the rooms and Settings', () => {
    expect(MENU_PAGES.map((p) => p.to)).toContain('/settings');
    expect(MENU_PAGES.map((p) => p.to)).toContain('/command');
  });

  it.each(MENU_PAGES.map((p) => [p.label, p.to]))('signed in: %s (%s) has a page', (_label, to) => {
    const page = fileURLToPath(new URL(`../../app/(app)${to}/page.tsx`, import.meta.url));
    expect(existsSync(page), page).toBe(true);
  });

  it.each(MENU_PAGES.map((p) => [p.label, p.to]))('practice tour: %s (%s) has a screen', (_label, to) => {
    expect(slugs(tourScreens())).toContain(slug(to));
  });

  it.each(MENU_PAGES.map((p) => [p.label, p.to]))('real-run preview: %s (%s) has a screen', (_label, to) => {
    expect(slugs(previewScreens())).toContain(slug(to));
  });

  it('the practice tour opens Settings, says it is practice, and sends Team to sign-in', async () => {
    const page = await PracticeScreen({
      params: Promise.resolve({ screen: 'settings' }),
      searchParams: Promise.resolve({}),
    });
    const html = renderToString(page);
    expect(html).toMatch(/<h1[^>]*>Settings<\/h1>/);
    expect(html).toContain('This is a made-up company');
    expect(html).toContain('href="/sign-in?next=%2Fsettings%2Fteam"');
    // The shell already holds the page's one <main>.
    expect(html).not.toContain('<main');
  });
});
