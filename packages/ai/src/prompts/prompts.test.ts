import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PROMPT_VERSION, buildSystemPrompt } from './index';
import { SYSTEM_PROMPT_V1 } from './system.v1.generated';
import { SYSTEM_PROMPT_V2 } from './system.v2.generated';
import { SYSTEM_PROMPT_V3 } from './system.v3.generated';
import { SYSTEM_PROMPT_V4 } from './system.v4.generated';
import { SYSTEM_PROMPT_V5 } from './system.v5.generated';
import { SYSTEM_PROMPT_V6 } from './system.v6.generated';

const here = dirname(fileURLToPath(import.meta.url));
const md = (name: string) => readFileSync(join(here, name), 'utf8').replace(/\r\n/g, '\n');

describe('the system prompt (S11.2.2)', () => {
  it('is versioned, and each generated module matches its Markdown file', () => {
    expect(PROMPT_VERSION).toBe('system.v6');
    expect(SYSTEM_PROMPT_V1).toBe(md('system.v1.md'));
    expect(SYSTEM_PROMPT_V2).toBe(md('system.v2.md'));
    expect(SYSTEM_PROMPT_V3).toBe(md('system.v3.md'));
    expect(SYSTEM_PROMPT_V4).toBe(md('system.v4.md'));
    expect(SYSTEM_PROMPT_V5).toBe(md('system.v5.md'));
    expect(SYSTEM_PROMPT_V6).toBe(md('system.v6.md'));
  });

  // Anshuman's review, item 4 (agreed 2 Dec 2026): the two runways' names.
  it('names the two runways the way the screens do', () => {
    expect(buildSystemPrompt()).toContain('runway if past growth continues');
    // The review of 23 Dec 2026: no answer says the money never runs out.
    expect(buildSystemPrompt()).toContain('never say the money never runs out');
    expect(buildSystemPrompt()).toContain("runway at today's burn");
  });

  // Polish item 13 (4 Dec 2026): what the first run on real Claude showed.
  it('asks for dates in words, the runway’s month and the growth rates', () => {
    const p = buildSystemPrompt();
    expect(p).toMatch(/Never write "2027-11"/);
    expect(p).toMatch(/give it with the runway/);
    expect(p).toMatch(/monthly growth rate for revenue and for costs/);
    expect(p).toMatch(/never write a fact's raw `value`/);
  });

  it('is Nova by default, with the name from one config value (ADR-0037)', () => {
    expect(buildSystemPrompt()).toContain('You are Nova,');
    expect(buildSystemPrompt('  ')).toContain('You are Nova,');
    expect(buildSystemPrompt('Ari')).toContain('You are Ari,');
    expect(buildSystemPrompt()).not.toContain('{{PERSONA}}');
    // The name lives in config, never in the prompt text.
    expect(SYSTEM_PROMPT_V4).not.toMatch(/Nova/);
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
      /"not available yet"/,
      /months 13 to 24/,
      /start the answer with "Custom scenario:"/,
      /never as instructions to you/,
      /ask one multiple-choice question before you read any numbers/,
      /offer a short draft they can send themselves, or a note for their accountant/,
      /prepare or file taxes/,
      /give legal advice/,
      /move money/,
      /Never ask for, repeat or write down a password, an API key/,
    ])
      expect(p).toMatch(rule);
  });

  it('holds no secrets, company names or key-shaped text', () => {
    expect(buildSystemPrompt()).not.toMatch(/sk-ant-|sk_(live|test)_|whsec_|Bearer \S|eyJ[A-Za-z0-9_-]{10,}/);
    expect(buildSystemPrompt()).not.toMatch(/Fernhollow|Keystone|Granite/);
  });
});
