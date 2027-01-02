import { handleURLCallback } from '@stripe/stripe-react-native';

/** A bank opens BARTR again after its own page. Stripe's sheet takes the link, and no page changes. */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!path.includes('stripe-redirect')) return path;
  await handleURLCallback(path).catch(() => false);
  return initial ? '/exchanges' : null;
}
