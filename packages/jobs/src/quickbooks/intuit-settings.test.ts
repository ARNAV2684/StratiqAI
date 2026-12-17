import { describe, expect, it } from 'vitest';
import { intuitAppSettings, intuitAppSettingsText } from './intuit-settings';

describe('the Intuit portal settings for one deployed address (QB-C)', () => {
  it('builds every address from APP_URL and WEB_URL, with no trailing slash doubled', () => {
    const s = intuitAppSettings({ appUrl: 'https://app.example.test/', webUrl: 'https://example.test/' });
    expect(s).toMatchObject({
      problems: [],
      scope: 'com.intuit.quickbooks.accounting',
      redirectUri: 'https://app.example.test/api/connect/quickbooks/callback',
      launchUrl: 'https://app.example.test/connections',
      disconnectUrl: 'https://app.example.test/connections',
      webhookUrl: 'https://app.example.test/api/webhooks/quickbooks',
      hostDomain: 'app.example.test',
      privacyUrl: 'https://example.test/legal/privacy',
      termsUrl: 'https://example.test/legal/terms',
    });
  });

  it('ticks exactly the record types the sync reads on the Webhooks page', () => {
    const s = intuitAppSettings({ appUrl: 'https://app.example.test', webUrl: 'https://example.test' });
    expect(s.webhookEntities).toContain('Account');
    expect(s.webhookEntities).toContain('JournalEntry');
    expect(s.webhookEntities).not.toContain('GeneralLedger'); // a report, not a record
    expect(new Set(s.webhookEntities).size).toBe(s.webhookEntities.length);
  });

  it('flags a local or http address, which Intuit refuses for production keys', () => {
    const local = intuitAppSettings({ appUrl: 'http://localhost:3000', webUrl: 'http://localhost:3001' });
    expect(local.problems.join(' ')).toMatch(/https/);
    expect(local.problems.join(' ')).toMatch(/localhost/);
    expect(local.problems.join(' ')).toMatch(/WEB_URL/);
    expect(intuitAppSettings({ appUrl: 'not a url', webUrl: 'https://x.test' }).problems[0]).toMatch(
      /not an address/,
    );
  });

  it('prints names, never values, and the problems last', () => {
    const text = intuitAppSettingsText(
      intuitAppSettings({ appUrl: 'http://localhost:3000', webUrl: 'https://example.test' }),
    );
    expect(text).toContain('INTUIT_PROD_CLIENT_SECRET');
    expect(text).not.toMatch(/INTUIT_PROD_CLIENT_SECRET=\S/);
    expect(text.trimEnd().split('\n').at(-1)).toMatch(/localhost/);
  });
});
