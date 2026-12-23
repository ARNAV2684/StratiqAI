/* eslint-disable no-console -- a command-line script: what it prints is its output. */
/**
 * QB-C · Prints what to type into the Intuit developer portal for one deployed address:
 *
 *   pnpm qb:intuit-settings https://app.example.com https://example.com
 *
 * The first address is the app (APP_URL), the second the public website (WEB_URL); either falls back
 * to the environment variable of that name. It reads no key and prints no secret, only addresses
 * and the names of the settings to fill. Exit 1 when an address would be refused by Intuit.
 * Steps around it: docs/runbooks/intuit-production-review.md.
 */
import { intuitAppSettings, intuitAppSettingsText } from '../src/quickbooks/intuit-settings';

const appUrl = process.argv[2] ?? process.env.APP_URL;
const webUrl = process.argv[3] ?? process.env.WEB_URL;
if (!appUrl || !webUrl) {
  console.error(
    'Usage: pnpm qb:intuit-settings <APP_URL> <WEB_URL>  (e.g. https://app.example.com https://example.com)',
  );
  process.exit(1);
}
const settings = intuitAppSettings({ appUrl, webUrl });
console.log(intuitAppSettingsText(settings));
process.exit(settings.problems.length > 0 ? 1 : 0);
