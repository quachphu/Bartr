import type { Metadata } from 'next';
import Link from 'next/link';

import { FormPage } from '@/components/form-page';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { topicGroups, topics } from '@/lib/contact-topics';

import styles from './contact.module.css';

export const metadata: Metadata = {
  title: 'Contact | BARTR',
  description: 'Write to the BARTR team about your account, safety, privacy, press or an idea.',
};

/** Figma: 05 Website, "Contact" (97:5754). Careers follows when the first role is confirmed. */
export default function Page() {
  return (
    <FormPage
      path={[{ href: '/', label: 'Home' }]}
      title="Contact us"
      text={['Please choose a topic, so that your message reaches the right person.']}
      aside={
        <>
          <Notice
            tone="warning"
            title="In danger now? Please call 911."
            text="Then write to us, and we will support you."
          />
          <Link href="/help" className="text-label text-link">
            Read the answers to common questions
          </Link>
        </>
      }
    >
      {topicGroups.map((group) => (
        <section key={group} className={styles.group}>
          <h2 className="text-label muted">{group}</h2>
          <ul>
            {Object.entries(topics)
              .filter(([, topic]) => topic.group === group)
              .map(([name, { title, summary, icon }]) => (
                <li key={name}>
                  <Link href={`/contact/${name}`}>
                    <Icon name={icon} />
                    <span>
                      <span className="text-h3">{title}</span>
                      <span className="text-body muted">{summary}</span>
                    </span>
                    <Icon name="chevronRight" />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </FormPage>
  );
}
