import type { Metadata } from 'next';
import Link from 'next/link';

import { SentPage } from '@/components/form-page';
import { referenceOf } from '@/lib/send';

export const metadata: Metadata = { title: 'Application sent | BARTR' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Figma: 05 Website, "Application sent" (267:27919). Without email there is no private link yet. */
export default async function Page({ searchParams }: Props) {
  const { number } = await searchParams;
  return (
    <SentPage
      title="Thank you. We received your application."
      text="Please keep your reference number. To change or withdraw your application, write to us with this number."
      number={referenceOf(number)}
      steps={[
        { title: 'Application received' },
        { title: 'A member of our team reads it' },
        { title: 'You receive our answer', text: 'By email, whatever the decision is.' },
      ]}
    >
      <Link href="/careers" className="button">
        Back to careers
      </Link>
      <Link href="/contact/other" className="button button-outline">
        Write to us
      </Link>
    </SentPage>
  );
}
