// S10 chunk F · The save door saves as the signed-in person, for their own company, whatever the body says
// (coordinator's condition, 2 Dec 2026), and the jobs package stays out of every browser bundle.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { saveRequestFor } from './save';

const member = { userId: 'u-signed-in', companyId: 'c-own' };

describe('the save request', () => {
  it('takes the person and the company from the session, never the body', () => {
    const body = {
      whatIf: { revenueGrowthPpm: 10_000 },
      reason: 'Seed closes in March',
      actorId: 'u-someone-else',
      userId: 'u-someone-else',
      companyId: 'c-another-company',
    };
    expect(saveRequestFor(member, body)).toEqual({
      companyId: 'c-own',
      actorId: 'u-signed-in',
      whatIf: { revenueGrowthPpm: 10_000 },
      reason: 'Seed closes in March',
    });
  });

  it('a body that isn’t an object still saves nothing but as the signed-in person', () => {
    expect(saveRequestFor(member, null)).toEqual({
      companyId: 'c-own',
      actorId: 'u-signed-in',
      whatIf: undefined,
      reason: undefined,
    });
  });
});

describe('the jobs package stays on the server', () => {
  const src = fileURLToPath(new URL('../..', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return files(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it('no client file imports @stratiq/jobs, and the save door is marked server-only', () => {
    const client = files(src).filter((f) => /^\s*['"]use client['"]/.test(readFileSync(f, 'utf8')));
    expect(client.length).toBeGreaterThan(0);
    expect(client.filter((f) => readFileSync(f, 'utf8').includes('@stratiq/jobs'))).toEqual([]);
    const route = readFileSync(join(src, 'app', 'api', 'what-if', 'save', 'route.ts'), 'utf8');
    expect(route.startsWith("import 'server-only';")).toBe(true);
  });
});
