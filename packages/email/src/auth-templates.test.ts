import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AUTH_TEMPLATE_FILES, renderAuthTemplates } from './auth-templates';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../../supabase/templates');

describe('Supabase Auth templates', () => {
  it.each(Object.entries(AUTH_TEMPLATE_FILES))(
    '%s.html matches the React Email template (run pnpm email:auth-templates)',
    async (key, file) => {
      const html = (await renderAuthTemplates())[key as keyof typeof AUTH_TEMPLATE_FILES];
      expect(readFileSync(join(dir, file), 'utf8')).toBe(html);
    },
  );

  it('keeps the one-time link going to /auth/confirm with the token', async () => {
    const { invite, recovery } = await renderAuthTemplates();
    expect(invite).toContain(
      'href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=invite&amp;next=/set-password"',
    );
    expect(recovery).toContain(
      'href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=recovery&amp;next=/reset-password"',
    );
  });
});
