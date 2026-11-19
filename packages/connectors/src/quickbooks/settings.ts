import { actionItem, type ActionItemDescriptor } from '../shared/items';
import { bool, obj, str } from '../shared/types';

/**
 * The company settings check (S7.2.1). Reads QuickBooks' `CompanyInfo` and `Preferences` and compares
 * them with what StratiqAI assumes: US dollars, the accounting basis the company told us, and its
 * fiscal-year start. A mismatch is flagged; it never stops the load.
 */
export type AccountingBasis = 'Accrual' | 'Cash';

export interface QuickBooksSettings {
  companyName: string | null;
  country: string | null;
  /** The basis QuickBooks uses for its own reports. */
  reportBasis: AccountingBasis | null;
  homeCurrency: string | null;
  multiCurrencyEnabled: boolean;
  /** 1–12. */
  fiscalYearStartMonth: number | null;
  /** When the books begin (`YYYY-MM-DD`), used to shorten the first load for a young company. */
  companyStartDate: string | null;
}

export interface SettingsMismatch {
  setting: 'home-currency' | 'multi-currency' | 'accounting-basis' | 'fiscal-year-start';
  expected: string;
  found: string;
  /** Plain English. */
  message: string;
}

export interface SettingsCheck {
  settings: QuickBooksSettings;
  mismatches: SettingsMismatch[];
  items: ActionItemDescriptor[];
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const monthNumber = (name: string | null): number | null => {
  if (!name) return null;
  const at = MONTHS.indexOf(name.toLowerCase());
  return at < 0 ? null : at + 1;
};
const monthName = (n: number): string => {
  const name = MONTHS[n - 1] ?? 'january';
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/** Accepts the API envelopes (`{ CompanyInfo: {…} }`, `{ Preferences: {…} }`) or the bare objects. */
export function readQuickBooksSettings(
  companyInfoResponse: unknown,
  preferencesResponse: unknown,
): QuickBooksSettings {
  const info = obj(companyInfoResponse, 'CompanyInfo') ?? companyInfoResponse;
  const prefs = obj(preferencesResponse, 'Preferences') ?? preferencesResponse;
  const currency = obj(prefs, 'CurrencyPrefs');
  const basis = str(obj(prefs, 'ReportPrefs'), 'ReportBasis');
  return {
    companyName: str(info, 'CompanyName'),
    country: str(info, 'Country'),
    reportBasis: basis === 'Accrual' || basis === 'Cash' ? basis : null,
    homeCurrency: str(obj(currency, 'HomeCurrency'), 'value'),
    multiCurrencyEnabled: bool(currency, 'MultiCurrencyEnabled') === true,
    fiscalYearStartMonth:
      monthNumber(str(info, 'FiscalYearStartMonth')) ??
      monthNumber(str(obj(prefs, 'AccountingInfoPrefs'), 'FirstMonthOfFiscalYear')),
    companyStartDate: str(info, 'CompanyStartDate'),
  };
}

export function checkQuickBooksSettings(input: {
  companyId: string;
  companyInfo: unknown;
  preferences: unknown;
  /** What the company's StratiqAI settings say. Left out: that setting is not compared. */
  expected?: { basis?: AccountingBasis; fiscalYearStartMonth?: number };
}): SettingsCheck {
  const settings = readQuickBooksSettings(input.companyInfo, input.preferences);
  const mismatches: SettingsMismatch[] = [];
  if (settings.homeCurrency !== 'USD')
    mismatches.push({
      setting: 'home-currency',
      expected: 'USD',
      found: settings.homeCurrency ?? 'unknown',
      message: `Your QuickBooks home currency is ${settings.homeCurrency ?? 'not set'}. StratiqAI works in US dollars only, so amounts in other currencies are stored and left out of your numbers.`,
    });
  if (settings.multiCurrencyEnabled)
    mismatches.push({
      setting: 'multi-currency',
      expected: 'off',
      found: 'on',
      message:
        'Multi-currency is switched on in QuickBooks. Transactions in currencies other than US dollars are stored and left out of your numbers.',
    });
  if (input.expected?.basis && settings.reportBasis && settings.reportBasis !== input.expected.basis)
    mismatches.push({
      setting: 'accounting-basis',
      expected: input.expected.basis,
      found: settings.reportBasis,
      message: `QuickBooks reports on the ${settings.reportBasis.toLowerCase()} basis, but your StratiqAI settings say ${input.expected.basis.toLowerCase()}. Check which one is right.`,
    });
  if (
    input.expected?.fiscalYearStartMonth &&
    settings.fiscalYearStartMonth &&
    settings.fiscalYearStartMonth !== input.expected.fiscalYearStartMonth
  )
    mismatches.push({
      setting: 'fiscal-year-start',
      expected: monthName(input.expected.fiscalYearStartMonth),
      found: monthName(settings.fiscalYearStartMonth),
      message: `QuickBooks starts your fiscal year in ${monthName(settings.fiscalYearStartMonth)}, but your StratiqAI settings say ${monthName(input.expected.fiscalYearStartMonth)}.`,
    });
  return {
    settings,
    mismatches,
    items: mismatches.map((m) =>
      actionItem({
        code: 'settings-mismatch',
        companyId: input.companyId,
        source: 'quickbooks',
        title: 'A QuickBooks setting differs from what we expected',
        message: m.message,
        dedupeKey: `${input.companyId}:quickbooks:settings-mismatch:${m.setting}`,
        details: { setting: m.setting, expected: m.expected, found: m.found },
      }),
    ),
  };
}
