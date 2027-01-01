import { redirect } from 'next/navigation';

/** Until the designed home page is built, visitors start at early access. */
export default function HomePage() {
  redirect('/early-access');
}
