import type { Metadata } from 'next';
import Link from 'next/link';

import { SentPage } from '@/components/form-page';

export const metadata: Metadata = { title: 'Account deleted | BARTR' };

/** Figma: 05 Website, "Account deletion confirmed" (100:13910). */
export default function Page() {
  return (
    <SentPage
      title="Your account has been deleted"
      text="Thank you for being part of BARTR. You are always welcome to come back."
    >
      <Link href="/" className="button">
        Go to the home page
      </Link>
    </SentPage>
  );
}
