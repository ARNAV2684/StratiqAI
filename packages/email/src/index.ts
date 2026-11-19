/**
 * Sending email (DEC-12). One interface, four adapters:
 *   - resend:  production email; used only when RESEND_API_KEY is set
 *   - mailpit: the mail catcher of a Supabase local stack (CI's throwaway database)
 *   - log:     on Arnav's machine, which has no local stack: each email is printed to the server log
 *   - memory:  for tests
 * Nothing here ever sends a real email unless a Resend key has been configured.
 */
export const EMAIL_PACKAGE = '@stratiq/email' as const;

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  /** A short label for the catalogue in docs/runbooks/emails.md, e.g. "lead-alert". */
  tag?: string;
}

export interface EmailResult {
  ok: boolean;
  adapter: 'mailpit' | 'resend' | 'log' | 'memory';
  id?: string;
  error?: string;
}

export interface EmailSender {
  readonly adapter: EmailResult['adapter'];
  send(message: EmailMessage): Promise<EmailResult>;
}

type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

/** "Name <a@b.c>" or "a@b.c" → { Name, Email } */
export function parseAddress(address: string): { Name: string; Email: string } {
  const m = address.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m ? { Name: m[1] ?? '', Email: m[2] ?? '' } : { Name: '', Email: address.trim() };
}

const toList = (to: string | string[]) => (Array.isArray(to) ? to : [to]);

/** Local development: posts to Mailpit's HTTP API. Messages show at http://127.0.0.1:54324. */
export function mailpitSender(opts: { url: string; defaultFrom: string; fetch?: FetchLike }): EmailSender {
  const doFetch: FetchLike = opts.fetch ?? (globalThis.fetch as unknown as FetchLike);
  return {
    adapter: 'mailpit',
    async send(message) {
      try {
        const res = await doFetch(`${opts.url.replace(/\/$/, '')}/api/v1/send`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            From: parseAddress(message.from ?? opts.defaultFrom),
            To: toList(message.to).map(parseAddress),
            ...(message.replyTo ? { ReplyTo: [parseAddress(message.replyTo)] } : {}),
            Subject: message.subject,
            HTML: message.html,
            Text: message.text ?? '',
            ...(message.tag ? { Tags: [message.tag] } : {}),
          }),
        });
        const body = await res.text();
        if (!res.ok)
          return {
            ok: false,
            adapter: 'mailpit',
            error: `mail catcher answered ${res.status}: ${body.slice(0, 200)}`,
          };
        let id: string | undefined;
        try {
          id = (JSON.parse(body) as { ID?: string }).ID;
        } catch {
          id = undefined;
        }
        return { ok: true, adapter: 'mailpit', id };
      } catch (e) {
        return {
          ok: false,
          adapter: 'mailpit',
          error: `mail catcher not reachable: ${(e as Error).message}`,
        };
      }
    },
  };
}

/** Production: Resend's HTTP API. Built now, used only when a key is set. */
export function resendSender(opts: { apiKey: string; defaultFrom: string; fetch?: FetchLike }): EmailSender {
  const doFetch: FetchLike = opts.fetch ?? (globalThis.fetch as unknown as FetchLike);
  return {
    adapter: 'resend',
    async send(message) {
      try {
        const res = await doFetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${opts.apiKey}` },
          body: JSON.stringify({
            from: message.from ?? opts.defaultFrom,
            to: toList(message.to),
            subject: message.subject,
            html: message.html,
            ...(message.text ? { text: message.text } : {}),
            ...(message.replyTo ? { reply_to: message.replyTo } : {}),
            ...(message.tag ? { tags: [{ name: 'kind', value: message.tag }] } : {}),
          }),
        });
        const body = await res.text();
        if (!res.ok) return { ok: false, adapter: 'resend', error: `Resend answered ${res.status}` };
        return { ok: true, adapter: 'resend', id: (JSON.parse(body) as { id?: string }).id };
      } catch (e) {
        return { ok: false, adapter: 'resend', error: (e as Error).message };
      }
    },
  };
}

/**
 * No Resend key and no mail catcher (local development against the cloud database): nothing is
 * sent. The recipient, subject and first link are printed to the server log instead.
 */
export function logSender(opts: { defaultFrom: string; log?: (line: string) => void }): EmailSender {
  const log = opts.log ?? ((line: string) => console.info(line));
  return {
    adapter: 'log',
    async send(message) {
      const link = message.html.match(/href="(https?:[^"]+)"/)?.[1];
      log(
        `[email, not sent] to ${toList(message.to).join(', ')} · "${message.subject}"` +
          (link ? ` · link: ${link}` : ''),
      );
      return { ok: true, adapter: 'log' };
    },
  };
}

/** Tests: keeps messages in memory. */
export function memorySender(): EmailSender & { sent: EmailMessage[] } {
  const sent: EmailMessage[] = [];
  return {
    adapter: 'memory',
    sent,
    async send(message) {
      sent.push(message);
      return { ok: true, adapter: 'memory', id: `mem_${sent.length}` };
    },
  };
}

/**
 * Picks the adapter from configuration: Resend when its key is set, else the mail catcher when there
 * is one (CI), else the server log.
 */
export function createEmailSender(config: {
  resendApiKey?: string;
  mailpitUrl?: string;
  defaultFrom: string;
  fetch?: FetchLike;
}): EmailSender {
  if (config.resendApiKey)
    return resendSender({
      apiKey: config.resendApiKey,
      defaultFrom: config.defaultFrom,
      fetch: config.fetch,
    });
  if (config.mailpitUrl)
    return mailpitSender({ url: config.mailpitUrl, defaultFrom: config.defaultFrom, fetch: config.fetch });
  return logSender({ defaultFrom: config.defaultFrom });
}

export * from './templates/index';
