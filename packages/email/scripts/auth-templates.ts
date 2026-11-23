/** Writes supabase/templates/{invite,recovery}.html from the React Email templates (S3.5.2). */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTH_TEMPLATE_FILES, renderAuthTemplates } from '../src/auth-templates';

const out = join(dirname(fileURLToPath(import.meta.url)), '../../../supabase/templates');
const html = await renderAuthTemplates();
for (const [key, file] of Object.entries(AUTH_TEMPLATE_FILES)) {
  writeFileSync(join(out, file), html[key as keyof typeof AUTH_TEMPLATE_FILES]);
  process.stdout.write(`wrote supabase/templates/${file}\n`);
}
