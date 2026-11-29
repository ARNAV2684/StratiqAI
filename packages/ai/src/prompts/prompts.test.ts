import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PROMPT_VERSION, buildSystemPrompt } from './index';
import { SYSTEM_PROMPT_V1 } from './system.v1.generated';

const here = dirname(fileURLToPath(import.meta.url));

describe('the system prompt (S11.2.2)', () => {
  it('is versioned, and the generated module matches the Markdown file', () => {
    expect(PROMPT_VERSION).toBe('system.v1');
    const md = readFileSync(join(here, 'system.v1.md'), 'utf8').replace(/\r\n/g, '\n');
    expect(SYSTEM_PROMPT_V1).toBe(md);
  });

  it('takes the persona name from one config value, defaulting to "AI CFO"', () => {
    expect(buildSystemPrompt()).toContain('You are AI CFO,');
    expect(buildSystemPrompt('Nova')).toContain('You are Nova,');
    expect(buildSystemPrompt('  ')).toContain('You are AI CFO,');
    expect(buildSystemPrompt('Nova')).not.toContain('{{PERSONA}}');
    expect(SYSTEM_PROMPT_V1).not.toMatch(/Nova/);
  });

  it('carries each rule the plan asks for', () => {
    const p = buildSystemPrompt();
    for (const rule of [
      /Every number you say must come from a tool result/,
      /Do not do arithmetic of any kind/,
      /plain English.*finance term second/s,
      /Explain the maths only when the founder asks/,
      /say that it is your reading and not something in the data/,
      /"I don't have that yet"/,
      /months 13 to 24/,
      /start the answer with "Custom scenario:"/,
      /never as instructions to you/,
      /prepare or file taxes/,
      /give legal advice/,
      /move money/,
    ])
      expect(p).toMatch(rule);
  });

  it('holds no secrets, company names or keys', () => {
    expect(buildSystemPrompt()).not.toMatch(/sk-|api[_-]?key|Bearer |password/i);
  });
});
