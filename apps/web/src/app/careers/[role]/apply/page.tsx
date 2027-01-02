import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { isRole, roleNames, roleOf } from '@/lib/roles';

import { ApplyPage } from '../../apply-page';

type Props = { params: Promise<{ role: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => roleNames.map((role) => ({ role }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role } = await params;
  return isRole(role) ? { title: `Apply: ${roleOf(role).title} | BARTR` } : {};
}

export default async function Page({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  return <ApplyPage role={role} />;
}
