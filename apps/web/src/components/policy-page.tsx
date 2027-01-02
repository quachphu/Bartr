import Link from 'next/link';

import { Icon } from './icon';
import styles from './policy-page.module.css';
import { PageTitle } from './page';

const idOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

type PolicyPageProps = {
  title: string;
  short: readonly string[];
  /** The one thing that a reader may want to do now. */
  action?: { readonly href: string; readonly label: string };
  parts: readonly { readonly title: string; readonly text: string }[];
};

/** Figma: 05 Website, "Terms of Service" (102:14642). The same texts as in the app. */
export function PolicyPage({ title, short, action, parts }: PolicyPageProps) {
  return (
    <>
      <PageTitle title={title} small="Effective date: to be set. This is a draft for review." />
      <div className={styles.page}>
        <nav aria-label="On this page">
          <h2 className="text-label">On this page</h2>
          <ul>
            {parts.map((part) => (
              <li key={part.title}>
                <a href={`#${idOf(part.title)}`} className="text-small">
                  {part.title}
                </a>
              </li>
            ))}
          </ul>
          <Link href="/policies" className="text-label text-link">
            All policies
          </Link>
        </nav>
        <div className={styles.text}>
          <div className={styles.short}>
            <h2 className="text-label">In short</h2>
            <ul>
              {short.map((point) => (
                <li key={point} className="text-body">
                  <Icon name="check" size={20} />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          {action && (
            <Link href={action.href} className="button">
              {action.label}
            </Link>
          )}
          {parts.map((part) => (
            <section key={part.title} id={idOf(part.title)}>
              <h2 className="text-h3">{part.title}</h2>
              <p className="text-body">{part.text}</p>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
