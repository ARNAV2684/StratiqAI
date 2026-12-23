/**
 * SEC5.B · The second check on a read of one company's rows. Every query already names the company, and the
 * database's own policies decide for a signed-in person. If a row of another company came back all the same,
 * the read stops here: nothing of it is returned, shown or sent to a model. The error names the read only,
 * never a company or a value.
 */
import { DbError } from './queries/accounts';

/** The rows, once each one is proved to be this company's. A row that doesn't say whose it is fails too. */
export function onlyCompanyRows<T extends { company_id?: unknown }>(
  operation: string,
  companyId: string,
  rows: readonly T[],
): T[] {
  if (rows.some((r) => r.company_id !== companyId))
    throw new DbError(operation, undefined, 'a row of another company came back');
  return [...rows];
}
