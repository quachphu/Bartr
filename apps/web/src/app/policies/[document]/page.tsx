import { isPolicy, policies } from '@bartr/content';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PolicyPage } from '@/components/policy-page';

type Props = { params: Promise<{ document: string }> };

/** Only these addresses exist. Any other one is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(policies).map((document) => ({ document }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { document } = await params;
  return isPolicy(document) ? { title: `${policies[document].title} | BARTR` } : {};
}

export default async function Page({ params }: Props) {
  const { document } = await params;
  if (!isPolicy(document)) notFound();
  return <PolicyPage {...policies[document]} />;
}
