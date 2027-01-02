import type { Metadata } from 'next';
import Link from 'next/link';

import { SentPage } from '@/components/form-page';
import { referenceOf } from '@/lib/send';

export const metadata: Metadata = { title: 'Request received | BARTR' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Figma: 05 Website, "Image request sent" (100:14789). */
export default async function Page({ searchParams }: Props) {
  const { number } = await searchParams;
  return (
    <SentPage
      title="We received your request."
      text="A member of our team reviews it before all other reports, and we act within 48 hours."
      number={referenceOf(number)}
    >
      <Link href="/help" className="button">
        Back to the help center
      </Link>
    </SentPage>
  );
}
