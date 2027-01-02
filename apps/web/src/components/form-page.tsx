import Link from 'next/link';
import type { ReactNode } from 'react';

import { Icon } from './icon';
import styles from './form-page.module.css';

type Step = { readonly href: string; readonly label: string };
type FormPageProps = {
  path: readonly Step[];
  title: string;
  text: readonly string[];
  /** Stands under the words on the left. */
  aside?: ReactNode;
  children: ReactNode;
};

/** Words on the left, the form on the right. On a phone the form follows the words. */
export function FormPage({ path, title, text, aside, children }: FormPageProps) {
  return (
    <div className={styles.page}>
      <div className={styles.words}>
        <Path steps={path} title={title} />
        <h1 className="text-h1">{title}</h1>
        {text.map((paragraph) => (
          <p key={paragraph} className="text-body-lg muted">
            {paragraph}
          </p>
        ))}
        {aside}
      </div>
      <div className={styles.form}>{children}</div>
    </div>
  );
}

export function Path({ steps, title }: { steps: readonly Step[]; title: string }) {
  return (
    <nav aria-label="You are here">
      <ol className={`text-small ${styles.path}`}>
        {steps.map(({ href, label }) => (
          <li key={href}>
            <Link href={href}>{label}</Link>
            <Icon name="chevronRight" size={16} />
          </li>
        ))}
        <li aria-current="page">{title}</li>
      </ol>
    </nav>
  );
}

type SentPageProps = {
  title: string;
  text: string;
  number?: string | null;
  steps?: readonly { readonly title: string; readonly text?: string }[];
  children: ReactNode;
};

/** The quiet page after a form was sent. */
export function SentPage({ title, text, number, steps, children }: SentPageProps) {
  return (
    <section className={styles.sent}>
      <span className={styles.circle}>
        <Icon name="check" />
      </span>
      <h1 className="text-h1">{title}</h1>
      <p className="text-body-lg muted">{text}</p>
      {number && (
        <div className={styles.number}>
          <p className="text-small muted">Your reference number</p>
          <p className="text-h3">{number}</p>
        </div>
      )}
      {steps && (
        <>
          <h2 className="text-h3">What happens next</h2>
          <ol className={styles.steps}>
            {steps.map((step, index) => (
              <li key={step.title}>
                <span className={index === 0 ? styles.done : undefined}>
                  {index === 0 && <Icon name="check" size={16} />}
                </span>
                <div>
                  <p className="text-label">{step.title}</p>
                  {step.text && <p className="text-small muted">{step.text}</p>}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <div className={styles.actions}>{children}</div>
    </section>
  );
}
