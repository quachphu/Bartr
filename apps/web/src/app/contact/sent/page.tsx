import type { Metadata } from 'next';
import Link from 'next/link';

import { SentPage } from '@/components/form-page';
import { referenceOf } from '@/lib/send';

export const metadata: Metadata = { title: 'Message sent | BARTR' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Figma: 05 Website, "Message sent" (97:6352) and "Safety message sent" (268:24429). */
export default async function Page({ searchParams }: Props) {
  const { topic, number } = await searchParams;
  const reference = referenceOf(number);
  if (topic === 'safety') {
    return (
      <SentPage
        title="Thank you for telling us."
        text="Our team reads your message before others. If you are in danger, please call 911."
        number={reference}
        steps={[
          { title: 'Message received' },
          {
            title: 'Our team reads it',
            text: 'We may pause an account while we look at it.',
          },
          {
            title: 'You receive our answer',
            text: 'By email. We never tell the other person who wrote to us.',
          },
        ]}
      >
        <Link href="/safety" className="button">
          Read about safety
        </Link>
        <Link href="/" className="button button-outline">
          Go to the home page
        </Link>
      </SentPage>
    );
  }
  return (
    <SentPage
      title="Thank you. We received your message."
      text="Please keep your reference number. It helps us to find your message."
      number={reference}
      steps={[
        { title: 'Message received' },
        { title: 'We give it to the right person' },
        { title: 'You receive our answer', text: 'By email.' },
      ]}
    >
      <Link href="/" className="button">
        Go to the home page
      </Link>
      <Link href="/help" className="button button-outline">
        Visit the help center
      </Link>
    </SentPage>
  );
}
