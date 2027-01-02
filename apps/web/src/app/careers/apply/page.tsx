import type { Metadata } from 'next';

import { ApplyPage } from '../apply-page';

export const metadata: Metadata = { title: 'Submit your resume | BARTR' };

export default function Page() {
  return <ApplyPage role="future" />;
}
