import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Path } from '@/components/form-page';
import { Icon } from '@/components/icon';
import { isRole, roleNames, roleOf } from '@/lib/roles';

import styles from '../careers.module.css';

type Props = { params: Promise<{ role: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => roleNames.map((role) => ({ role }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role } = await params;
  if (!isRole(role)) return {};
  const { title, summary } = roleOf(role);
  return { title: `${title} | BARTR`, description: summary };
}

const days = ['30 days', '60 days', '90 days'] as const;

/** Figma: 05 Website, "Role: …" (97:3888). "Your first 90 days" and "You do not need" are new. */
export default async function Page({ params }: Props) {
  const { role: name } = await params;
  if (!isRole(name)) notFound();
  const role = roleOf(name);
  return (
    <div className={styles.role}>
      <div className={styles.text}>
        <header>
          <Path steps={[{ href: '/careers', label: 'Careers' }]} title={role.title} />
          <h1 className="text-h1">{role.title}</h1>
          <p className="text-body-lg muted">{role.summary}</p>
        </header>
        <Points title="What you will own" points={role.owns} />
        <Points title="What you bring" points={role.brings} />
        <section>
          <h2 className="text-h3">You do not need</h2>
          <p className="text-body muted">{role.notNeeded}</p>
        </section>
        <section>
          <h2 className="text-h3">Your first 90 days</h2>
          <ol>
            {role.first90.map((text, index) => (
              <li key={text}>
                <span className="text-label">{days[index]}</span>
                <span className="text-body muted">{text}</span>
              </li>
            ))}
          </ol>
        </section>
        <Points
          title="Good to know"
          points={[
            'BARTR is at the very beginning. Plans change, and you help to decide them',
            'BARTR members must be 18 or older. The same rule applies to our team',
            'We welcome people of every background. Tell us if you need any support during the process',
          ]}
        />
      </div>
      <aside className={styles.facts} aria-label="Facts about this role">
        <dl>
          {[
            ['Team', role.team],
            ['Place', role.place],
            ['Time', 'To be agreed. Students are welcome'],
            ['Pay and equity', 'Not set yet. We discuss them openly in the first conversation'],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-label">{label}</dt>
              <dd className="text-body muted">{value}</dd>
            </div>
          ))}
        </dl>
        <Link href={`/careers/${name}/apply`} className="button">
          Apply for this role
        </Link>
      </aside>
    </div>
  );
}

function Points({ title, points }: { title: string; points: readonly string[] }) {
  return (
    <section>
      <h2 className="text-h3">{title}</h2>
      <ul>
        {points.map((point) => (
          <li key={point} className="text-body muted">
            <Icon name="check" size={20} />
            {point}
          </li>
        ))}
      </ul>
    </section>
  );
}
