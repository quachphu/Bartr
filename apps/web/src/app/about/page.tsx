import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Closing,
  closingButton,
  Columns,
  LinkList,
  PageTitle,
  PictureAndWords,
  Section,
  WidePhoto,
} from '@/components/page';
import campus from '@/photos/campus.jpg';
import knits from '@/photos/knits.jpg';

export const metadata: Metadata = {
  title: 'About | BARTR',
  description: 'Why we build a clothing exchange for students, and what we stand for.',
};

/** Figma: 05 Website, "About" (96:3209). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="Clothes should be worn, not stored"
        text="BARTR is a student company. We build a simple and safe way for students to pass clothes to each other on campus."
      />
      <WidePhoto photo={campus} />
      <Section>
        <Columns
          isMain
          points={[
            {
              title: 'Our vision',
              text: 'Every campus has one shared wardrobe, where good clothes always find the next person who will wear them.',
            },
            {
              title: 'Our mission',
              text: 'To make secondhand commerce more accessible, affordable and sustainable within university communities.',
            },
          ]}
        />
      </Section>
      <PictureAndWords
        tinted
        wordsFirst
        photo={knits}
        title="Why we started"
        text={[
          'Students buy clothes for one event, one season or one interview. Afterwards, those clothes often remain in a closet or are discarded at the end of the semester.',
          'Many marketplaces rely on shipping, unknown sellers and fees that appear at the end. We believe that students who share a campus deserve a simpler way.',
        ]}
      />
      <Section title="What we stand for">
        <Columns
          lined
          points={[
            {
              title: 'Clear by default',
              text: 'One total price and plain language. People know what happens before they agree.',
            },
            {
              title: 'Safe before fast',
              text: 'We choose the option that protects a student, even when it takes one more step.',
            },
            {
              title: 'Made to last',
              text: 'We care for things that stay useful for a long time: clothes, software and trust.',
            },
          ]}
        />
      </Section>
      <Section tinted title="Learn more about us">
        <LinkList
          rows={[
            {
              href: '/impact',
              title: 'Impact',
              text: 'What happens to clothes, and what we can change',
            },
            { href: '/press', title: 'Press', text: 'Facts, logo and contact for journalists' },
            {
              href: '/safety',
              title: 'Safety',
              text: 'Clear rules, public places and people who read',
            },
          ]}
        />
      </Section>
      <Closing
        title="Bring BARTR to your campus"
        text="We open one campus at a time, together with students."
      >
        <Link href="/campuses" className={closingButton}>
          Request your campus
        </Link>
      </Closing>
    </>
  );
}
