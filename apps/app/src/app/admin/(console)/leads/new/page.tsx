import type { Metadata } from 'next';
import Link from 'next/link';
import { AddClientForm } from '@/components/admin/add-client-form';
import { a } from '@/components/admin/ui';
import { requireStaff } from '@/lib/auth/session';
import { addClientAction } from '../../actions';

export const metadata: Metadata = { title: 'Add client · StratiqAI' };

/** Add a client by hand: the same two roles that may convert a lead. */
export default async function AddClientPage() {
  await requireStaff(['admin', 'sales']);
  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/leads" className={a.link}>
          Leads
        </Link>{' '}
        / Add client
      </p>
      <h1 className={`mt-1 ${a.h1}`}>Add client</h1>
      <p className={`mt-1 mb-6 max-w-xl ${a.muted}`}>
        This creates the company and emails the person an invite. They set their own password and go straight
        to onboarding, as the company&apos;s owner.
      </p>
      <section className={`max-w-xl ${a.card}`}>
        <AddClientForm add={addClientAction} />
      </section>
    </main>
  );
}
