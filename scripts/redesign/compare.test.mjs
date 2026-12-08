// Redesign · The comparer must notice a wrong, lost or invented number, or it proves nothing.
import { describe, expect, it } from 'vitest';
import { againstSaved, comparePage, compareToRun, tokens } from './compare.mjs';

const page = (over = {}) => ({
  headings: ['Will the money last?'],
  figures: [{ key: 'available_cash|as-of|', text: '$736,461' }],
  numbers: ['$72,776'],
  words: 'Money runs out in August 2027, 9 months from now. Revenue +10.47% a month.',
  controls: ['radio: Worst'],
  links: [],
  marks: [],
  errors: [],
  ...over,
});
const cents = (value) => ({ metric: 'available_cash', period: 'as-of', scenario: '', value, unit: 'cents' });

describe('one page, old against new', () => {
  it('passes a page that says the same things', () => {
    expect(comparePage(page(), page())).toEqual({ wrong: [], missing: [], look: [] });
  });
  it('catches a figure that changed', () => {
    const now = page({ figures: [{ key: 'available_cash|as-of|', text: '$736,462' }] });
    expect(comparePage(page(), now).wrong).toEqual(['available_cash|as-of|: was $736,461, now $736,462']);
  });
  it('catches one wrong copy of a figure shown twice', () => {
    const figures = [...page().figures, { key: 'available_cash|as-of|', text: '$1' }];
    expect(comparePage(page(), page({ figures })).wrong).toHaveLength(1);
  });
  it('catches a figure that can no longer be clicked', () => {
    const now = page({ figures: [], numbers: ['$736,461', '$72,776'] });
    expect(comparePage(page(), now).missing).toEqual(['figure available_cash|as-of| ($736,461)']);
  });
  it('catches a number in plain words, and a month', () => {
    const now = page({ words: 'Money runs out in July 2027, 9 months from now. Revenue +10.74% a month.' });
    expect(comparePage(page(), now).missing).toEqual(['number August 2027', 'number +10.47%']);
    expect(comparePage(page(), now).look).toHaveLength(2);
  });
  it('catches a lost page and a page that breaks', () => {
    expect(comparePage(page(), undefined).missing).toEqual(['the whole page']);
    expect(comparePage(page(), page({ errors: ['boom'] })).wrong).toEqual(['page error: boom']);
  });
  it('lists a lost button for a person to look at', () => {
    expect(comparePage(page(), page({ controls: [] })).look).toEqual(['controls: gone: radio: Worst']);
  });
});

describe('a figure against its saved row', () => {
  it.each([
    ['$736,461', cents(73646111), true],
    ['$736,462', cents(73646111), false],
    ['$736K', cents(73646111), true],
    ['$737K', cents(73646111), false],
    ['−$123,456', cents(-12345600), true],
    ['$123,456', cents(-12345600), false],
    ['—', cents(null), true],
    ['$0', undefined, false],
    ['17.3%', { unit: 'bp', value: 1730 }, true],
    ['9.79 months', { unit: 'months_x100', value: 979 }, true],
    ['August 2027', { unit: 'yyyymm', value: 202708 }, true],
    ['July 2027', { unit: 'yyyymm', value: 202708 }, false],
  ])('%s', (text, row, ok) => {
    expect(againstSaved(text, row) === null).toBe(ok);
  });
  it('names the page and figure that is wrong, and counts what it checked', () => {
    const record = { 'sandbox/forecast': page(), 'tour/forecast': page() };
    expect(compareToRun(record, [cents(1)])).toEqual({
      checked: 1,
      wrong: ['sandbox/forecast: available_cash|as-of| shows $736,461: saved as 0.01'],
    });
  });
});

it('reads numbers and months out of words', () => {
  expect([...tokens('In August 2027 it was −$2,500, up 17.3%, or $1.2M.')]).toEqual([
    'August 2027',
    '2027',
    '−$2,500',
    '17.3%',
    '$1.2M',
  ]);
});
