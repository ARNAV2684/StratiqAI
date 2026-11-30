import { Suspense } from 'react';
import type { Metadata } from 'next';
import { RowsTable } from '@/components/nova/drill/rows-table';

export const metadata: Metadata = { title: 'Rows · StratiqAI' };

/** The full table behind a number (S9.3.4): every row, with search, filter and CSV. */
export default function RowsPage() {
  return (
    <Suspense fallback={null}>
      <RowsTable />
    </Suspense>
  );
}
