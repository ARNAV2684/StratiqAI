import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const good = {
  name: 'Ada Founder',
  work_email: 'ada@example.com',
  company: 'Example Co',
  stage: 'seed',
  loi_interest: false,
  website: '',
  started_at: 1_700_000_000_000,
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request('http://web.test/api/early-access', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

describe('POST /api/early-access', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('APP_URL', 'http://app.test');
    vi.stubEnv('LEADS_FORWARD_SECRET', 'test-secret-not-real');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('forwards a good lead to {APP_URL}/api/leads and answers 201', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    const response = await post(good, { 'x-forwarded-for': '203.0.113.9' });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://app.test/api/leads');
    expect(JSON.parse(String(init?.body))).toEqual(good);
    const sent = init?.headers as Record<string, string>;
    // The visitor's address goes on signed (ST3), never as a bare x-forwarded-for.
    expect(sent['x-sq-visitor-ip']).toBe('203.0.113.9');
    expect(sent['x-sq-visitor-sig']).toMatch(/^[0-9a-f]{64}$/);
    expect(sent).not.toHaveProperty('x-forwarded-for');
  });

  it('answers 400 with field messages and does not call the app when the lead is bad', async () => {
    const response = await post({ ...good, work_email: 'nope' });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.errors).toHaveProperty('work_email');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 400 for a body that is not JSON', async () => {
    const response = await post('this is not json');
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 201 to a filled honeypot and sends nothing on', async () => {
    const response = await post({ ...good, website: 'https://spam.example' });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 502 "unavailable" when the app has no /api/leads yet', async () => {
    fetchMock.mockResolvedValue(new Response('Not found', { status: 404 }));
    const response = await post(good);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ ok: false, error: 'unavailable' });
  });

  it('answers 502 "unavailable" when the app cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const response = await post(good);
    expect(response.status).toBe(502);
  });

  it('passes a 429 from the app on', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'Too many requests' }), { status: 429 }),
    );
    const response = await post(good);
    expect(response.status).toBe(429);
  });
});
