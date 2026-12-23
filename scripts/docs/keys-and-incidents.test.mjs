// Security sprint SEC5.D: the SQL a person copies in an incident is the SQL the database test runs, and no
// secret can join the app without a way to replace it.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (path) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const incidents = read('docs/runbooks/incidents.md');
const keys = read('docs/runbooks/rotate-keys.md');

describe('the incident steps', () => {
  const test = read('supabase/tests/database/0034_incident_steps.test.sql');
  it.each(['lock', 'everyone', 'unlock', 'trace'])(
    'its "%s" SQL is word for word what the database test runs',
    (step) => {
      const sql = incidents.match(
        new RegExp(`<!-- sql:${step} -->\\s+\`\`\`sql\\n([\\s\\S]*?)\\n\`\`\``),
      )?.[1];
      expect(sql?.length).toBeGreaterThan(100);
      expect(test).toContain(`insert into runbook values ('${step}', $runbook$\n${sql}\n$runbook$);`);
    },
  );
});

describe('replacing a key', () => {
  const looksSecret = /KEY|SECRET|TOKEN|PASSWORD|DSN|DB_URL/;
  const inTheApp = [...read('.env.example').matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]);
  const inCi = readdirSync(join(root, '.github', 'workflows')).flatMap((file) =>
    [...read(`.github/workflows/${file}`).matchAll(/secrets\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]),
  );
  const names = [...new Set([...inTheApp.filter((n) => looksSecret.test(n)), ...inCi])].filter(
    (n) => n !== 'GITHUB_TOKEN', // GitHub makes a new one for every run
  );

  it('finds the keys', () => {
    expect(names).toContain('SUPABASE_SECRET_KEY');
    expect(names).toContain('PRODUCTION_DB_PASSWORD');
    expect(names.length).toBeGreaterThan(20);
  });
  it.each(names)('%s has its steps, or is listed as not a secret', (name) => {
    expect(keys).toContain(`\`${name}\``);
  });
});
