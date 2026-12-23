// Security sprint SEC5.C: the SQL a person copies from the deletion runbook is the SQL the database test runs.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (path) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const runbook = read('docs/runbooks/delete-a-company.md');
const test = read('supabase/tests/database/0011_every_company_table.test.sql');

describe('the deletion runbook', () => {
  it.each(['held', 'logins', 'delete'])(
    'its "%s" SQL is word for word what the database test runs',
    (step) => {
      const sql = runbook.match(new RegExp(`<!-- sql:${step} -->\\s+\`\`\`sql\\n([\\s\\S]*?)\\n\`\`\``))?.[1];
      expect(sql?.length).toBeGreaterThan(100);
      expect(test).toContain(`insert into runbook values ('${step}', $runbook$\n${sql}\n$runbook$);`);
    },
  );
});
