import { describe, expect, it } from 'vitest';
import { readCompanyDetails } from './company-details';

const good = {
  name: ' Acme ',
  legal_name: 'Acme, Inc.',
  website: 'acme.com',
  stage: '',
  team_size: '12',
  fiscal_year_start_month: '4',
  timezone: 'Asia/Kolkata',
};

const read = (change: Partial<Record<keyof typeof good, string>> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...good, ...change })) form.set(k, v);
  return readCompanyDetails(form);
};
const errorsOf = (change: Parameters<typeof read>[0]) => {
  const result = read(change);
  return 'fieldErrors' in result ? Object.keys(result.fieldErrors) : [];
};

describe('the company details form', () => {
  it('keeps what was typed, trimmed, and empty boxes as nothing', () => {
    expect(read({ legal_name: '', website: '' })).toEqual({
      details: {
        name: 'Acme',
        legal_name: null,
        website: null,
        stage: null,
        team_size: 12,
        fiscal_year_start_month: 4,
        timezone: 'Asia/Kolkata',
      },
    });
  });

  it('takes ordinary web addresses and refuses the rest', () => {
    for (const website of ['https://www.acme.com/about?x=1', 'acme.co.uk', 'http://acme.io'])
      expect(errorsOf({ website })).toEqual([]);
    for (const website of ['acme', 'javascript:alert(1)', 'acme .com', 'ftp://acme.com'])
      expect(errorsOf({ website })).toEqual(['website']);
  });

  it('names each box that needs a look', () => {
    expect(errorsOf({ name: '  ' })).toEqual(['name']);
    expect(errorsOf({ stage: 'unicorn' })).toEqual(['stage']);
    for (const team_size of ['0', '2.5', 'ten', '-3', '100001'])
      expect(errorsOf({ team_size })).toEqual(['team_size']);
    for (const fiscal_year_start_month of ['', '0', '13'])
      expect(errorsOf({ fiscal_year_start_month })).toEqual(['fiscal_year_start_month']);
    for (const timezone of ['', 'Mars/Olympus']) expect(errorsOf({ timezone })).toEqual(['timezone']);
  });
});
