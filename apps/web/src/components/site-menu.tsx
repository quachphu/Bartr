'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { sitePages } from '@/lib/site-pages';

import { Icon } from './icon';
import styles from './site.module.css';

const phonePages = sitePages.filter(
  ({ group, href }) => group === 'Company' || group === 'Product' || href === '/help',
);

/** The menu of a computer, and the button with all pages of a phone. Figma 98:10897. */
export function SiteMenu() {
  const here = usePathname();
  const link = (page: (typeof sitePages)[number], look: string | undefined) => (
    <Link
      key={page.href}
      href={page.href}
      aria-current={page.href === here ? 'page' : undefined}
      className={look}
    >
      {page.label}
    </Link>
  );
  return (
    <>
      <nav aria-label="Main" className={styles.wideMenu}>
        {sitePages
          .filter((page) => page.menu)
          .toSorted((one, other) => (one.menu ?? 0) - (other.menu ?? 0))
          .map((page) => link(page, `text-label ${styles.menuLink}`))}
      </nav>
      {/* A new page starts with a closed menu. */}
      <details key={here} className={styles.phoneMenu}>
        <summary aria-label="Menu">
          <span className={styles.whenClosed}>
            <Icon name="menu" />
          </span>
          <span className={styles.whenOpen}>
            <Icon name="close" />
          </span>
        </summary>
        <nav aria-label="All pages">
          {phonePages.map((page) => link(page, `text-h3 ${styles.phoneLink}`))}
          <Link href="/early-access" className="button">
            Join early access
          </Link>
        </nav>
      </details>
    </>
  );
}
