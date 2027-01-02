import type { Metadata } from 'next';
import Link from 'next/link';

import { FormPage } from '@/components/form-page';

export const metadata: Metadata = { title: 'An exchange is open | BARTR' };

/** Figma: 05 Website, "Delete Account, something is open" (100:13651). */
export default function Page() {
  return (
    <FormPage
      path={[
        { href: '/help', label: 'Help center' },
        { href: '/delete-account', label: 'Delete Account' },
      ]}
      title="Please complete your exchanges first"
      text={[
        'Another student is counting on you. Your account was not changed.',
        'Please open the app and complete or cancel your open exchanges. Then you can delete your account.',
      ]}
    >
      <Link href="/contact/exchange" className="button">
        I would like some help
      </Link>
      <Link href="/" className="button button-outline">
        Go to the home page
      </Link>
    </FormPage>
  );
}
