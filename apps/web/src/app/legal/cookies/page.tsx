import { LegalPage } from '@/components/legal-page';
import { analyticsEnabled } from '@/lib/analytics';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: 'Cookie policy',
  description: 'Draft. The cookies this website uses.',
  path: '/legal/cookies',
  noindex: true,
});

export default function CookiesPage() {
  const on = analyticsEnabled();
  return (
    <LegalPage title="Cookie policy">
      <p>This page will list every cookie and similar technology this website uses, and what each is for.</p>
      {on ? (
        <p>
          What is true today: analytics is switched on. If you press “Accept” on the notice, we count page
          visits and form sends, and we keep your choice in your browser&apos;s local storage. Nothing you
          type into a form is recorded, and this website sets no cookies of its own. If you press “No thanks”,
          nothing is counted.
        </p>
      ) : (
        <p>
          What is true today: this website sets no cookies and runs no analytics. If analytics is switched on
          later, a notice will ask you first, and nothing will be counted unless you accept.
        </p>
      )}
    </LegalPage>
  );
}
