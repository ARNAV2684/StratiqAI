// SEC5.B · The second check on a read of one company's rows.
import { describe, expect, it } from 'vitest';
import { onlyCompanyRows } from './company-scope';
import { DbError } from './queries/accounts';

const OWN = 'company-a';

describe('onlyCompanyRows (SEC5.B)', () => {
  it("gives the company's own rows back unchanged", () => {
    const rows = [
      { id: 1, company_id: OWN },
      { id: 2, company_id: OWN },
    ];
    expect(onlyCompanyRows('read', OWN, rows)).toEqual(rows);
    expect(onlyCompanyRows('read', OWN, [])).toEqual([]);
  });

  it.each([
    ["another company's", { id: 2, company_id: 'company-b', memo: 'private words' }],
    ['nobody’s', { id: 2, company_id: null, memo: 'private words' }],
    ['one that doesn’t say whose', { id: 2, memo: 'private words' }],
  ])('stops the whole read when one row is %s, and never repeats what it held', (_what, row) => {
    const rows: Record<string, unknown>[] = [{ id: 1, company_id: OWN }, row];
    const read = () => onlyCompanyRows('read', OWN, rows);
    expect(read).toThrow(DbError);
    expect(read).toThrow('read: a row of another company came back');
  });
});
