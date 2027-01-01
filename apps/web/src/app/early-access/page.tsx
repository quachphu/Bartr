import type { Metadata } from 'next';

import { Icon } from '@/components/icon';
import { contactEmail } from '@/lib/site-pages';

import styles from './early-access.module.css';
import { SignUpForm } from './sign-up-form';

export const metadata: Metadata = {
  title: 'Join early access | BARTR',
  description: 'Be among the first students to try BARTR, and help us improve it.',
};

const facts = [
  'Free to join, without any commitment. It takes about 2 minutes.',
  'BARTR opens first at CSULB. Students from other universities may join the list as well.',
  'For university students who are 18 or older.',
  'We write to you about early access, testing and the launch. Other news is your choice.',
];

// From the drafted Privacy Policy (Figma 102:15153). When that page is approved, link to it instead.
const answers = [
  {
    question: 'What we collect',
    answer: 'Your email, university, interests and answers, and your name if you give it.',
  },
  {
    question: 'Reason',
    answer: 'To invite you to early access and testing, and to understand what students need.',
  },
  { question: 'Who can see it', answer: 'Our team, and Google, which stores the form.' },
  { question: 'Kept for', answer: 'Until you ask us to remove them.' },
];

/** Figma: 05 Website, "Early access" (402:24098 on a computer, 402:24733 on a phone). */
export default function EarlyAccessPage() {
  return (
    <div className={styles.page}>
      <div className={styles.words}>
        <h1 className="text-h1">Join early access</h1>
        <p className="text-body-lg muted">
          Be among the first students to try BARTR, and help us improve it before it opens to
          everyone.
        </p>
        <ul className={styles.facts}>
          {facts.map((fact) => (
            <li key={fact} className="text-body">
              <Icon name="check" />
              {fact}
            </li>
          ))}
        </ul>
        <p className="text-small muted">
          To leave the list, please write to{' '}
          <a href={`mailto:${contactEmail}`} className={styles.email}>
            {contactEmail}
          </a>
          .
        </p>
        <details>
          <summary className="text-label text-link">How we use your answers</summary>
          <dl className={styles.answers}>
            {answers.map(({ question, answer }) => (
              <div key={question}>
                <dt className="text-label">{question}</dt>
                <dd className="text-small muted">{answer}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
      <SignUpForm />
    </div>
  );
}
