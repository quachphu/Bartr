import Link from 'next/link';

import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { contactEmail, groups, sitePages } from '@/lib/site-pages';

import styles from './site.module.css';

export function SiteFooter() {
  const columns = groups
    .map((group) => ({ group, pages: sitePages.filter((page) => page.group === group) }))
    .filter(({ pages }) => pages.length > 0);

  return (
    <footer className={styles.footer}>
      <div className={styles.footerTop}>
        <div className={styles.brand}>
          <Logo />
          <p className="text-body muted">Clothes shared by students, on campus.</p>
          <p className={`text-label ${styles.stores}`}>
            <Icon name="phone" size={20} />
            Coming soon to iPhone and Android
          </p>
        </div>
        {columns.map(({ group, pages }) => (
          <nav key={group} aria-label={group}>
            <h2 className="text-label">{group}</h2>
            <ul>
              {pages.map((page) => (
                <li key={page.href}>
                  <Link href={page.href} className={`text-small ${styles.footerLink}`}>
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="text-label">Contact</h2>
          <a href={`mailto:${contactEmail}`} className={`text-small ${styles.footerLink}`}>
            {contactEmail}
          </a>
        </div>
      </div>
      <div className={`text-small muted ${styles.bottomLine}`}>
        <p>© BARTR, by Team ReThread</p>
        <p>BARTR is not a service of any university.</p>
      </div>
    </footer>
  );
}
