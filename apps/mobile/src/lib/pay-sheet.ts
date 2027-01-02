import { initPaymentSheet, initStripe, presentPaymentSheet } from '@stripe/stripe-react-native';

import { BackendError } from './backend';

const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
/** Our number at Apple. Without it, the sheet has cards only on an iPhone. */
const merchantIdentifier = process.env.EXPO_PUBLIC_APPLE_MERCHANT_ID;

/** Where a bank sends the student after its own page. `+native-intent.ts` catches it. */
export const returnLink = 'bartr://stripe-redirect';

/**
 * Stripe's sheet with Apple Pay, Google Pay and cards. Our code never sees a card number. It ends when the
 * sheet is closed, and that is not an answer: the caller asks our server how the payment is.
 */
export async function openPaySheet(clientSecret: string, isDark: boolean): Promise<void> {
  try {
    await initStripe({
      publishableKey,
      urlScheme: 'bartr',
      ...(merchantIdentifier && { merchantIdentifier }),
    });
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'BARTR',
      paymentIntentClientSecret: clientSecret,
      returnURL: returnLink,
      style: isDark ? 'alwaysDark' : 'alwaysLight',
      googlePay: { merchantCountryCode: 'US', testEnv: publishableKey.startsWith('pk_test_') },
      ...(merchantIdentifier && { applePay: { merchantCountryCode: 'US' } }),
    });
    if (error) throw new Error(error.code);
  } catch {
    throw new BackendError('stripe_away');
  }
  await presentPaymentSheet();
}
