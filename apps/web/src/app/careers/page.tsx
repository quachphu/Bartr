import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Closing,
  closingButton,
  Columns,
  LinkList,
  PageTitle,
  Section,
  WidePhoto,
} from '@/components/page';
import { roleNames, roleOf } from '@/lib/roles';
import campus from '@/photos/campus.jpg';

import styles from './careers.module.css';

export const metadata: Metadata = {
  title: 'Careers | BARTR',
  description: 'Join the founding team of BARTR and build something your campus will use.',
};

/** Figma: 05 Website, "Careers" (97:3523). The roles are real, so they replace the four examples. */
export default function Page() {
  return (
    <>
      <PageTitle
        title="Build something your campus will use"
        text="BARTR is small, so your work reaches students in days, not years. We are looking for the first people of our founding team."
      >
        <div className={styles.actions}>
          <a href="#open-roles" className="button">
            View open roles
          </a>
          <Link href="/careers/apply" className="button button-outline">
            Submit your resume
          </Link>
        </div>
      </PageTitle>
      <WidePhoto photo={campus} />
      <Section title="Who we look for">
        <Columns
          points={[
            {
              icon: 'user',
              title: 'You act like an owner',
              text: 'You see a problem and you solve it, also when it is nobody’s task. You answer for the result, not only for your part.',
            },
            {
              icon: 'hanger',
              title: 'You show what you made',
              text: 'Something you built, designed, organized or grew yourself tells us more than a title or a school.',
            },
            {
              icon: 'help',
              title: 'You learn in the open',
              text: 'You say what you do not know, you ask for an honest opinion, and you change your mind when the facts change.',
            },
          ]}
        />
      </Section>
      <div id="open-roles">
        <Section tinted title="Open roles">
          <LinkList
            rows={roleNames.map((name) => {
              const { title, summary } = roleOf(name);
              return { href: `/careers/${name}`, title, text: summary };
            })}
          />
        </Section>
      </div>
      <Section title="What you can expect">
        <Columns
          points={[
            {
              icon: 'edit',
              title: 'Real responsibility',
              text: 'You own a part of the company, from the first idea to the students who use it.',
            },
            {
              icon: 'calendar',
              title: 'Time for your classes',
              text: 'Many of us study. We plan around exams and keep meetings short.',
            },
            {
              icon: 'user',
              title: 'People who teach each other',
              text: 'We review each other’s work with care and explain our reasons.',
            },
          ]}
        />
      </Section>
      <Section title="How we hire">
        <Columns
          lined
          points={[
            {
              title: '1  Apply',
              text: 'Please send your resume through this website. A cover letter is not needed.',
            },
            { title: '2  Talk', text: 'A 30 minute conversation with two people from the team.' },
            {
              title: '3  Try',
              text: 'A small task that looks like the real work, and never longer than two hours.',
            },
            {
              title: '4  Decide',
              text: 'We answer every applicant, whatever the decision is.',
            },
          ]}
        />
      </Section>
      <Closing
        title="Is there no suitable role today?"
        text="Please send us your resume, and we will contact you when a role suits you."
      >
        <Link href="/careers/apply" className={closingButton}>
          Submit your resume
        </Link>
      </Closing>
    </>
  );
}
