// Security sprint SEC2.C · The company switcher: one company shows just its name; several companies list the
// others with their roles, each posting only its own company ID to the server action (checked again there).
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/switch-company', () => ({ switchCompanyAction: async () => {} }));

const { CompanySwitcher } = await import('./company-switcher');

const m = (company_id: string, name: string, role: 'owner' | 'admin' | 'member' | 'viewer') =>
  ({ company_id, role, company: { id: company_id, name } }) as never;
const acme = m('0c000000-0000-4000-8000-00000000000a', 'Acme', 'admin');
const globex = m('0c000000-0000-4000-8000-00000000000b', 'Globex', 'viewer');

describe('company switcher (SEC2.C)', () => {
  it('shows only the name for someone in one company, as before', () => {
    const html = renderToString(<CompanySwitcher active={acme} memberships={[acme]} />);
    expect(html).toContain('Acme');
    expect(html).not.toContain('<details');
    expect(html).not.toContain('companyId');
    expect(html).not.toContain('Switch company');
  });

  it('lists the other companies with their roles, never the active one', () => {
    const html = renderToString(<CompanySwitcher active={acme} memberships={[acme, globex]} />);
    expect(html).toContain('<details');
    // Said in words: Arnav looked for a switch and couldn't find one behind the bare name (23 Dec 2026).
    expect(html).toContain('Switch company');
    expect(html).toContain('>Company<');
    expect(html).toContain('Switch to');
    expect(html).toContain('Globex');
    expect(html).toContain('Viewer');
    expect(html).toContain('value="0c000000-0000-4000-8000-00000000000b"');
    expect(html).not.toContain('value="0c000000-0000-4000-8000-00000000000a"');
  });
});
