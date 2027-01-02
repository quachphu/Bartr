import type { Metadata } from 'next';
import Link from 'next/link';

import { SentPage } from '@/components/form-page';

export const metadata: Metadata = { title: 'Request sent | BARTR' };

/** Figma: 05 Website, "Campus request sent" (97:7183). */
export default function Page() {
  return (
    <SentPage
      title="Thank you for your request."
      text="Every request counts. We will write to you when we plan to open on your campus."
    >
      <Link href="/campuses" className="button">
        Back to campuses
      </Link>
    </SentPage>
  );
}
