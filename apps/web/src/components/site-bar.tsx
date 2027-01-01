import Link from 'next/link';

import { Logo } from '@/components/logo';
import { sitePages } from '@/lib/site-pages';

import styles from './site.module.css';

export function SiteBar() {
  const menu = sitePages.filter((page) => page.inMenu);

  return (
    <header className={styles.bar}>
      <Link href="/early-access" className={styles.home}>
        <Logo />
      </Link>
      {menu.length > 0 && (
        <nav aria-label="Main">
          {menu.map((page) => (
            <Link key={page.href} href={page.href} className={`text-label ${styles.menuLink}`}>
              {page.label}
            </Link>
          ))}
        </nav>
      )}
      <Link href="/early-access" className="button button-small">
        Join early access
      </Link>
    </header>
  );
}
