import { describe, expect, it, vi } from 'vitest';
import { forwardLead, leadsEndpoint } from './forward-lead';
import type { LeadPayload } from './lead';

const lead: LeadPayload = {
  name: 'Ada Founder',
  work_email: 'ada@example.com',
  company: 'Example Co',
  stage: 'seed',
  loi_interest: false,
  website: '',
  started_at: 1_700_000_000_000,
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function stub(answer: () => Response | Promise<Response>) {
  return vi.fn<typeof fetch>(async () => answer());
}

describe('leadsEndpoint', () => {
  it('builds {APP_URL}/api/leads with or without a trailing slash', () => {
    expect(leadsEndpoint('http://localhost:3000')).toBe('http://localhost:3000/api/leads');
    expect(leadsEndpoint('https://app.example.com/')).toBe('https://app.example.com/api/leads');
  });
});

describe('forwardLead', () => {
  it('posts the lead as JSON to the app and passes a 201 on', async () => {
    const fetchImpl = stub(() => json(201, { ok: true }));
    const result = await forwardLead(lead, {
      appUrl: 'http://app.test',
      fetchImpl,
      visitorHeaders: { 'x-sq-visitor-ip': '203.0.113.9' },
    });

    expect(result).toEqual({ status: 201, body: { ok: true } });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('http://app.test/api/leads');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(lead);
    const headers = init?.headers as Record<string, string>;
    expect(headers['content-type']).toBe('application/json');
    expect(headers['x-sq-visitor-ip']).toBe('203.0.113.9');
    expect(headers).not.toHaveProperty('x-forwarded-for');
  });

  it('sends no visitor headers when there are none', async () => {
    const fetchImpl = stub(() => json(201, { ok: true }));
    await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl });
    const headers = fetchImpl.mock.calls[0]![1]?.headers as Record<string, string>;
    expect(headers).not.toHaveProperty('x-sq-visitor-ip');
  });

  it("passes the app's field errors on for a 400", async () => {
    const fetchImpl = stub(() =>
      json(400, { ok: false, errors: { work_email: 'Use a work email.', odd: 7 } }),
    );
    const result = await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl });
    expect(result).toEqual({ status: 400, body: { ok: false, errors: { work_email: 'Use a work email.' } } });
  });

  it('copes with a 400 that has no readable body', async () => {
    const fetchImpl = stub(() => new Response('nope', { status: 400 }));
    const result = await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl });
    expect(result).toEqual({ status: 400, body: { ok: false, errors: {} } });
  });

  it('passes a 429 on', async () => {
    const fetchImpl = stub(() => json(429, { ok: false, error: 'Too many requests' }));
    const result = await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl });
    expect(result).toEqual({ status: 429, body: { ok: false, error: 'Too many requests' } });
  });

  it.each([404, 405, 500, 503, 200, 302])('treats a %i from the app as unavailable', async (status) => {
    const fetchImpl = stub(() => new Response('', { status }));
    const result = await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl });
    expect(result).toEqual({ status: 502, body: { ok: false, error: 'unavailable' } });
  });

  it('treats a refused connection as unavailable', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed');
    });
    const result = await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl });
    expect(result).toEqual({ status: 502, body: { ok: false, error: 'unavailable' } });
  });

  it('gives up after the timeout', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('timed out', 'TimeoutError')),
          );
        }),
    );
    const result = await forwardLead(lead, { appUrl: 'http://app.test', fetchImpl, timeoutMs: 20 });
    expect(result.status).toBe(502);
  });
});
