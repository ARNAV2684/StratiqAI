import { requireStaff } from '@/lib/auth/session';

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireStaff();
  const denied = (await searchParams).denied === '1';
  return (
    <main>
      <h1 className="text-2xl font-semibold">Admin console</h1>
      {denied ? (
        <p
          role="alert"
          className="mt-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          Your staff role doesn&apos;t include that page.
        </p>
      ) : null}
      <p className="mt-2 text-slate-600">Leads, clients and invites arrive in S3.4.</p>
    </main>
  );
}
