import Link from 'next/link';
import { PageHeader } from '@stratiq/ui/nova';
import { link } from '@/components/styles';
import { Team } from './team';

/** The team on its own page (the same team as on Settings): where links to `/settings/team` land. */
export default function TeamSettingsPage() {
  return (
    <div className="stack">
      <PageHeader
        title="Team"
        sub={
          <>
            <Link href="/settings" className={link}>
              Settings
            </Link>{' '}
            / Team
          </>
        }
      />
      <Team heading={false} />
    </div>
  );
}
