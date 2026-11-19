import { describe, it, expect } from 'vitest';
import { createEmailSender, logSender, memorySender, parseAddress } from './index';

const fakeFetch = (status: number, body: string) => {
  const calls: { url: string; body: string; headers: Record<string, string> }[] = [];
  const fn = async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => {
    calls.push({ url, body: init.body, headers: init.headers });
    return { ok: status < 300, status, text: async () => body };
  };
  return Object.assign(fn, { calls });
};

describe('@stratiq/email', () => {
  it('parses addresses', () => {
    expect(parseAddress('StratiqAI <hello@x.test>')).toEqual({ Name: 'StratiqAI', Email: 'hello@x.test' });
    expect(parseAddress('a@b.test')).toEqual({ Name: '', Email: 'a@b.test' });
  });

  it('uses the mail catcher when there is no Resend key', async () => {
    const f = fakeFetch(200, '{"ID":"abc"}');
    const sender = createEmailSender({
      mailpitUrl: 'http://127.0.0.1:54324',
      defaultFrom: 'S <s@x.test>',
      fetch: f,
    });
    const r = await sender.send({ to: 'founder@x.test', subject: 'Hi', html: '<p>Hi</p>' });
    expect(r).toEqual({ ok: true, adapter: 'mailpit', id: 'abc' });
    expect(f.calls[0]?.url).toBe('http://127.0.0.1:54324/api/v1/send');
    expect(JSON.parse(f.calls[0]!.body).To).toEqual([{ Name: '', Email: 'founder@x.test' }]);
  });

  it('uses Resend only when its key is set', async () => {
    const f = fakeFetch(200, '{"id":"re_1"}');
    const sender = createEmailSender({
      resendApiKey: 'key',
      mailpitUrl: 'http://x',
      defaultFrom: 's@x.test',
      fetch: f,
    });
    expect(sender.adapter).toBe('resend');
    expect(await sender.send({ to: ['a@x.test'], subject: 's', html: 'h' })).toEqual({
      ok: true,
      adapter: 'resend',
      id: 're_1',
    });
    expect(f.calls[0]?.url).toBe('https://api.resend.com/emails');
  });

  it('reports a failure without throwing', async () => {
    const sender = createEmailSender({
      mailpitUrl: 'http://x',
      defaultFrom: 's@x.test',
      fetch: fakeFetch(500, 'boom'),
    });
    const r = await sender.send({ to: 'a@x.test', subject: 's', html: 'h' });
    expect(r.ok).toBe(false);
  });

  it('keeps messages in memory for tests', async () => {
    const m = memorySender();
    await m.send({ to: 'a@x.test', subject: 's', html: 'h' });
    expect(m.sent).toHaveLength(1);
  });
});

describe('without Resend or a mail catcher', () => {
  it('prints the email to the log and sends nothing', async () => {
    expect(createEmailSender({ defaultFrom: 'a@b.c' }).adapter).toBe('log');
    const lines: string[] = [];
    const sender = logSender({ defaultFrom: 'a@b.c', log: (l) => lines.push(l) });
    const r = await sender.send({
      to: 'team@example.com',
      subject: 'New lead',
      html: '<a href="http://localhost:3000/admin/leads/1">Open</a>',
    });
    expect(r).toEqual({ ok: true, adapter: 'log' });
    expect(lines).toEqual([
      '[email, not sent] to team@example.com · "New lead" · link: http://localhost:3000/admin/leads/1',
    ]);
  });
});
