import type { Metadata } from 'next';
import Link from 'next/link';

import { Logo } from '@/components/logo';
import { Closing, closingButton, PageTitle, Section } from '@/components/page';

import styles from './press.module.css';

export const metadata: Metadata = {
  title: 'Press | BARTR',
  description: 'Facts about BARTR, our logo and a direct contact.',
};

const facts = [
  [
    'What BARTR is',
    'A mobile app where verified university students sell, swap, borrow and give away clothes on campus',
  ],
  ['Who can join', 'Students who are 18 or older and have a school email'],
  ['Where', 'Starting at one campus in California'],
  ['How it earns money', 'A fee on purchases, a service fee on loans and a cost for withdrawals'],
  ['Company', 'Team ReThread, a student team'],
] as const;

/** Figma: 05 Website, "Press" (97:5137). */
export default function Page() {
  return (
    <>
      <PageTitle title="Press" text="Facts, our logo and a direct contact.">
        <Link href="/contact/press" className="button">
          Contact the press team
        </Link>
      </PageTitle>
      <Section tinted title="Facts">
        <dl className={styles.facts}>
          {facts.map(([fact, answer]) => (
            <div key={fact}>
              <dt className="text-label">{fact}</dt>
              <dd className="text-body muted">{answer}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section
        title="Our logo"
        text="Please do not change the color, the shape or the space around the logo."
      >
        <div className={styles.logo}>
          <Logo />
        </div>
        <Link href="/contact/press" className="text-label text-link">
          Ask for the files
        </Link>
      </Section>
      <Closing
        title="Do you have a deadline?"
        text="Please tell us the day, and we will do our best to answer in time."
      >
        <Link href="/contact/press" className={closingButton}>
          Contact us
        </Link>
      </Closing>
    </>
  );
}
