import type { Metadata } from 'next';
import Link from 'next/link';
import { helpTopics } from '@bartr/content';

import { Closing, closingButton, LinkList, PageTitle, Section } from '@/components/page';

import styles from './help.module.css';

/** The website cannot see the switches, so it shows only what always works. */
const open = helpTopics.filter(({ needs }) => !needs);

export const metadata: Metadata = {
  title: 'Help | BARTR',
  description: 'Answers about swapping, meeting, safety and your account.',
};

/** Figma: 05 Website, "Help center" (100:9749). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="How can we help?"
        text="These answers are also in the app, where you can search them."
      />
      {open.map(({ title, answers }, index) => (
        <Section key={title} title={title} tinted={index % 2 === 0}>
          <div className={styles.answers}>
            {Object.values(answers).map(({ question, text }) => (
              <details key={question}>
                <summary className="text-h3">{question}</summary>
                {text.map((paragraph) => (
                  <p key={paragraph} className="text-body muted">
                    {paragraph}
                  </p>
                ))}
              </details>
            ))}
          </div>
        </Section>
      ))}
      <Section title="Without the app">
        <LinkList
          rows={[
            {
              href: '/delete-account',
              title: 'Delete Account',
              text: 'With a code that we send to your school email.',
            },
            {
              href: '/remove-image',
              title: 'Remove a private image',
              text: 'If BARTR shows an intimate image of you without your consent.',
            },
          ]}
        />
      </Section>
      <Closing
        title="Do you need another answer?"
        text="Our team reads every message. In an emergency, call 911 first."
      >
        <Link href="/contact" className={closingButton}>
          Contact us
        </Link>
      </Closing>
    </>
  );
}
