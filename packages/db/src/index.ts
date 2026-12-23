/** Generated Supabase types and typed queries. */
export const DB_PACKAGE = '@stratiq/db' as const;

export type { Database, Json } from './database.types';
export * from './types';
export * from './queries/accounts';
export { onlyCompanyRows } from './company-scope';
export * from './nova-review';
