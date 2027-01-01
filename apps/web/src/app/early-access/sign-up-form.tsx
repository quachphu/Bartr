'use client';

import { useRef, useState } from 'react';

import { Icon } from '@/components/icon';
import { earlyAccessForm } from '@/lib/site-pages';

import styles from './early-access.module.css';

const longestWait = 15_000;

type State = 'closed' | 'opening' | 'open' | 'sent' | 'failed';

/** Google sets its own cookies, so its form loads only after the visitor asks for it. */
export function SignUpForm() {
  const [state, setState] = useState<State>('closed');
  const timer = useRef<number | undefined>(undefined);
  const section = useRef<HTMLElement>(null);

  function open() {
    window.clearTimeout(timer.current);
    // eslint-disable-next-line bartr/no-timer -- a blocked frame sends no event, so only time can tell
    timer.current = window.setTimeout(() => setState('failed'), longestWait);
    setState('opening');
  }

  /** The first page Google loads is the form. The next one is its short confirmation. */
  function loaded() {
    window.clearTimeout(timer.current);
    if (state === 'opening') {
      setState('open');
      return;
    }
    setState('sent');
    section.current?.scrollIntoView();
  }

  const newTab = (
    <a
      href={earlyAccessForm.page}
      target="_blank"
      rel="noopener noreferrer"
      className="text-label text-link"
    >
      Open it in a new tab
    </a>
  );

  if (state === 'closed') {
    return (
      <section className={styles.card}>
        <h2 className="text-h3">Sign-up form</h2>
        <p className="text-body muted">
          The form opens here on this page. It is provided by Google, and Google may then set its
          own cookies.
        </p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={open}>
            Open the form
          </button>
          {newTab}
        </div>
      </section>
    );
  }

  if (state === 'failed') {
    return (
      <section className={styles.card} role="alert">
        <div className={styles.message}>
          <Icon name="alert" />
          <div>
            <h2 className="text-h3">The form did not open</h2>
            <p className="text-body muted">
              Please check your connection and try again. A browser setting can also block the form.
              In that case, please open it in a new tab.
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={open}>
            Try again
          </button>
          {newTab}
        </div>
      </section>
    );
  }

  return (
    <section ref={section}>
      <p className={`text-body muted ${styles.opening}`} role="status">
        {state === 'opening' ? 'The form is opening…' : ''}
      </p>
      <iframe
        src={earlyAccessForm.embedded}
        title="Early access sign-up form"
        className={`${styles.form} ${state === 'sent' ? styles.sent : ''}`}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        referrerPolicy="no-referrer"
        onLoad={loaded}
      />
      {newTab}
    </section>
  );
}
