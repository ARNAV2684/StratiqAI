import {
  INTUIT_ACCOUNTING_SCOPE,
  QB_LIST_ENTITIES,
  QB_TRANSACTION_ENTITIES,
} from '@stratiq/connectors/quickbooks';
import { QUICKBOOKS_CALLBACK_PATH } from './deps';

/**
 * QB-C · What to type into the Intuit developer portal for one deployed address, so nothing is
 * copied by hand (docs/runbooks/intuit-production-review.md). Addresses and names only: no key.
 */
export interface IntuitAppSettings {
  appUrl: string;
  /** Problems that would make Intuit refuse the production settings. */
  problems: string[];
  scope: string;
  /** "Redirect URIs" on the keys' page (development and production each list it). */
  redirectUri: string;
  /** "Launch URL": where a founder lands from QuickBooks. */
  launchUrl: string;
  /** "Disconnect URL": where a founder lands after disconnecting us inside QuickBooks. */
  disconnectUrl: string;
  /** "Endpoint URL" on the Webhooks page. */
  webhookUrl: string;
  /** The record types to tick on the Webhooks page: the ones the sync reads. */
  webhookEntities: string[];
  /** "Host domain". */
  hostDomain: string;
  privacyUrl: string;
  termsUrl: string;
  /** Where each value from Intuit goes, by environment. */
  envNames: { development: string[]; production: string[]; switches: string[] };
}

const trim = (url: string) => url.replace(/\/+$/, '');

export function intuitAppSettings(input: { appUrl: string; webUrl: string }): IntuitAppSettings {
  const appUrl = trim(input.appUrl);
  const webUrl = trim(input.webUrl);
  const problems: string[] = [];
  let host = '';
  try {
    const parsed = new URL(appUrl);
    host = parsed.host;
    if (parsed.protocol !== 'https:')
      problems.push(`APP_URL is ${parsed.protocol}//: Intuit takes only https addresses for production keys`);
    if (['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname))
      problems.push('APP_URL is this computer: Intuit must reach the deployed app, not localhost');
  } catch {
    problems.push(`APP_URL "${appUrl}" is not an address`);
  }
  if (!/^https:\/\//.test(webUrl))
    problems.push('WEB_URL is not https: the privacy and terms pages must be on the public website');
  return {
    appUrl,
    problems,
    scope: INTUIT_ACCOUNTING_SCOPE,
    redirectUri: `${appUrl}${QUICKBOOKS_CALLBACK_PATH}`,
    launchUrl: `${appUrl}/connections`,
    disconnectUrl: `${appUrl}/connections`,
    webhookUrl: `${appUrl}/api/webhooks/quickbooks`,
    webhookEntities: [...QB_LIST_ENTITIES, ...QB_TRANSACTION_ENTITIES],
    hostDomain: host,
    privacyUrl: `${webUrl}/legal/privacy`,
    termsUrl: `${webUrl}/legal/terms`,
    envNames: {
      development: ['INTUIT_CLIENT_ID', 'INTUIT_CLIENT_SECRET', 'INTUIT_WEBHOOK_VERIFIER_TOKEN'],
      production: [
        'INTUIT_PROD_CLIENT_ID',
        'INTUIT_PROD_CLIENT_SECRET',
        'INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN',
      ],
      switches: ['INTUIT_ALLOW_PRODUCTION=true', 'INTUIT_ENVIRONMENT=production (optional)'],
    },
  };
}

/** The same settings as lines to print. */
export function intuitAppSettingsText(s: IntuitAppSettings): string {
  const lines = [
    `Intuit developer portal settings for ${s.appUrl}`,
    '',
    `Scope (both key sets):        ${s.scope} only`,
    `Redirect URI (both key sets): ${s.redirectUri}`,
    `Host domain:                  ${s.hostDomain}`,
    `Launch URL:                   ${s.launchUrl}`,
    `Disconnect URL:               ${s.disconnectUrl}`,
    `Privacy policy URL:           ${s.privacyUrl}`,
    `End-user licence / terms URL: ${s.termsUrl}`,
    '',
    `Webhooks endpoint (each key set's Webhooks page): ${s.webhookUrl}`,
    `Tick these record types: ${s.webhookEntities.join(', ')}`,
    '',
    "Then, in ..\\.secrets\\local.env and the deployment's settings (values never in chat or the repo):",
    `  development keys page → ${s.envNames.development.join(', ')}`,
    `  production keys page  → ${s.envNames.production.join(', ')}`,
    `  switches              → ${s.envNames.switches.join(', ')}`,
  ];
  if (s.problems.length > 0) lines.push('', 'Fix first:', ...s.problems.map((p) => `  - ${p}`));
  return lines.join('\n');
}
