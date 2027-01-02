import { detailRows, loanPrice, priceWords, sizeWords, wayWords } from '@bartr/content';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { getItem, photoAddress } from '@/lib/backend';

import styles from './item.module.css';

const isId = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** The page and its small picture in a message need the same item, so it is read once. */
const findItem = cache(async (id: string) => (isId.test(id) ? getItem(id) : null));

type ItemPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const item = await findItem((await params).id);
  if (!item) return { title: 'Item not found | BARTR' };
  const { title, photos } = item;
  const description = `${priceWords(item)}. ${sizeWords(item)}.`;
  return {
    title: `${title} | BARTR`,
    description,
    // A student can take an item away at any time. A search engine would still show it.
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      siteName: 'BARTR',
      type: 'website',
      images: photos.slice(0, 1).map(({ id }) => ({ url: photoAddress(id), alt: title })),
    },
    twitter: { card: 'summary_large_image' },
  };
}

/** Figma: 05 Website, "Shared item" (98:10393 and 98:10556). */
export default async function Page({ params }: ItemPageProps) {
  const item = await findItem((await params).id);
  if (!item) notFound();
  const { title, photos, price, ways, lend } = item;
  const [front] = photos;
  return (
    <div className={styles.page}>
      {front && (
        // eslint-disable-next-line @next/next/no-img-element -- our storage already sends a small JPEG
        <img src={photoAddress(front.id)} alt={title} className={styles.photo} />
      )}
      <div className={styles.words}>
        <div className={styles.top}>
          <p className="text-h2">
            {lend && price ? loanPrice(price.total_cents, lend.hours) : priceWords(item)}
          </p>
          <h1 className="text-h2">{title}</h1>
          {price && <p className="text-small muted">The total price, including the service fee</p>}
        </div>
        <dl className={styles.facts}>
          {[...detailRows(item), ['Ways', wayWords(ways)]].map(([name, value]) => (
            <div key={name}>
              <dt className="text-label">{name}</dt>
              <dd className="text-body">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-body muted">
          In the BARTR app, verified students see who offers it, ask a question and make an offer.
          The app opens soon.
        </p>
        <Link href="/early-access" className="button">
          Join early access
        </Link>
      </div>
    </div>
  );
}
