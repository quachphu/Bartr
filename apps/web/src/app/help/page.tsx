import type { Metadata } from 'next';
import { contactEmail, helpTopics } from '@bartr/content';

import { Closing, closingButton, PageTitle, Section } from '@/components/page';
import { writeTo } from '@/lib/site-pages';

import styles from './help.module.css';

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
      {helpTopics.map(({ title, answers }, index) => (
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
      <Closing
        title="Do you need another answer?"
        text={`Please write to ${contactEmail}. In an emergency, call 911 first.`}
      >
        <a href={writeTo('Question')} className={closingButton}>
          Contact us
        </a>
      </Closing>
    </>
  );
}
