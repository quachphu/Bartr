import Link from 'next/link';

import { Logo } from '@/components/logo';
import { SiteMenu } from '@/components/site-menu';

import styles from './site.module.css';

export function SiteBar() {
  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.home}>
        <Logo />
      </Link>
      <SiteMenu />
      <Link href="/early-access" className={`button button-small ${styles.barButton}`}>
        Join early access
      </Link>
    </header>
  );
}
