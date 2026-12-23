/** Security sprint SEC5.E · What an alert says, who gets it, and that none is lost or sent twice. */
import { readFileSync } from 'node:fs';
import { beforeEach, expect, it } from 'vitest';
import { logSender, memorySender, type EmailSender } from '@stratiq/email';
import type { AlertFacts } from './rules';
import { sendDueAlerts, type AlertDeps } from './send';

const NOW = Date.parse('2026-12-23T12:00:00Z');
const MIN = 60_000;
const SAM = 'a0000000-0000-4000-8000-000000000001';
const OLGA = 'a0000000-0000-4000-8000-000000000002';

let facts: AlertFacts;
let recorded: string[];
let mail: ReturnType<typeof memorySender>;

beforeEach(() => {
  recorded = [];
  mail = memorySender();
  facts = {
    failures: Array.from({ length: 10 }, (_, i) => ({
      at: NOW - (i + 1) * MIN,
      kind: 'password' as const,
      login: 'mark-olga',
      staffPage: false,
    })),
    syncs: [{ companyId: 'acme', source: 'quickbooks', status: 'failed', finishedAt: NOW - MIN }],
    accesses: [
      { id: 'x1', staffUserId: SAM, companyId: 'acme', openedAt: NOW - MIN, expiresAt: NOW + 59 * MIN },
    ],
    sent: [],
  };
});

const deps = (over: Partial<AlertDeps> = {}): AlertDeps => ({
  facts: async () => facts,
  loginFor: async (mark) => (mark === 'mark-olga' ? { userId: OLGA, place: 'Acme' } : null),
  loginPlace: async () => 'Acme',
  companyName: async () => 'Acme',
  staffName: async () => 'Sam Support',
  record: async (alert) => {
    recorded.push(alert.key);
    facts.sent.push({ key: alert.key, at: NOW });
  },
  sender: mail,
  to: 'owner@stratiq.test',
  appUrl: 'https://app.test',
  ...over,
});

it('sends all three to the named person, and says what to do', async () => {
  expect(await sendDueAlerts(deps(), NOW)).toEqual({ sent: 3 });
  expect(mail.sent.map((m) => m.to)).toEqual(Array(3).fill('owner@stratiq.test'));
  expect(mail.sent.map((m) => m.subject)).toEqual([
    'StratiqAI alert: 10 failed sign-ins in 15 minutes',
    'StratiqAI alert: the QuickBooks sync failed for Acme',
    'StratiqAI alert: Sam Support opened Acme’s numbers',
  ]);
  const [signIns, sync, access] = mail.sent.map((m) => m.text ?? '');
  expect(signIns).toContain('11:50 UTC');
  expect(signIns).toContain(`Acme (user id ${OLGA})`);
  expect(sync).toContain('old numbers');
  expect(access).toContain('12:59 UTC');
  for (const m of mail.sent) expect(m.html).toMatch(/href="https:\/\/(github\.com|app\.test\/admin)\//);
});

it('every "What to do" button opens a part of the runbook that exists', async () => {
  facts.failures.push(
    ...facts.failures.slice(0, 5).map((f) => ({ ...f, kind: 'code' as const, login: OLGA })),
  );
  await sendDueAlerts(deps(), NOW);
  const opened = mail.sent.flatMap((m) => m.html.match(/alerts\.md#([a-z-]+)/)?.[1] ?? []);
  expect(opened).toHaveLength(3);
  const runbook = readFileSync(new URL('../../../../docs/runbooks/alerts.md', import.meta.url), 'utf8');
  const parts = [...runbook.matchAll(/^## (.+?)\r?$/gm)].map((m) => m[1]!.toLowerCase().replaceAll(' ', '-'));
  for (const part of opened) expect(parts).toContain(part);
});

it('the next look sends nothing again', async () => {
  await sendDueAlerts(deps(), NOW);
  expect(await sendDueAlerts(deps(), NOW)).toEqual({ sent: 0 });
  expect(mail.sent).toHaveLength(3);
});

it('says so when the address tried has no login here', async () => {
  await sendDueAlerts(deps({ loginFor: async () => null }), NOW);
  expect(mail.sent[0]?.text).toContain('No login here has that address');
});

it('one that can’t be sent is not marked as sent, and the others still go', async () => {
  const flaky: EmailSender = {
    adapter: 'resend',
    send: async (m) =>
      m.subject.includes('sync')
        ? { ok: false, adapter: 'resend', error: 'Resend answered 403' }
        : mail.send(m),
  };
  await expect(sendDueAlerts(deps({ sender: flaky }), NOW)).rejects.toThrow(/1 of 3 alerts.*403/);
  expect(recorded).toEqual(['sign-ins', 'break-glass:x1']);
});

it('with nobody named to receive them the job fails, where it can be seen, and keeps them waiting', async () => {
  await expect(sendDueAlerts(deps({ to: '' }), NOW)).rejects.toThrow(/SECURITY_ALERTS_TO/);
  expect(recorded).toEqual([]);
});

it('one only printed, as on a laptop with no email key, is not marked as sent', async () => {
  const lines: string[] = [];
  const sender = logSender({ defaultFrom: 'x@y.test', log: (l) => lines.push(l) });
  expect(await sendDueAlerts(deps({ sender }), NOW)).toEqual({ sent: 0, printed: 3 });
  expect(lines).toHaveLength(3);
  expect(recorded).toEqual([]);
});
