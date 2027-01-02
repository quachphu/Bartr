import {
  handleURLCallback,
  initPaymentSheet,
  initStripe,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';

import { redirectSystemPath } from '@/app/+native-intent';
import { openPaySheet } from '@/lib/pay-sheet';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
// Stripe's part is native code, so a test sees only what we give to it.
jest.mock('@stripe/stripe-react-native', () => ({
  initStripe: jest.fn(),
  initPaymentSheet: jest.fn(async () => ({})),
  presentPaymentSheet: jest.fn(async () => ({})),
  handleURLCallback: jest.fn(async () => true),
}));

test('the sheet opens for the payment of our server, and asks for nothing more', async () => {
  await openPaySheet('secret_1', true);

  const given = jest.mocked(initPaymentSheet).mock.lastCall![0];
  expect(given).toMatchObject({
    merchantDisplayName: 'BARTR',
    paymentIntentClientSecret: 'secret_1',
    returnURL: 'bartr://stripe-redirect',
    style: 'alwaysDark',
  });
  // Without our number at Apple, the sheet must not offer Apple Pay.
  expect(given).not.toHaveProperty('applePay');
  expect(given).not.toHaveProperty('customerId');
  expect(presentPaymentSheet).toHaveBeenCalledTimes(1);
});

test('a sheet that cannot open is one of our problems', async () => {
  jest
    .mocked(initPaymentSheet)
    .mockResolvedValueOnce({ error: { code: 'Failed' } } as Awaited<
      ReturnType<typeof initPaymentSheet>
    >);
  await expect(openPaySheet('secret_2', false)).rejects.toMatchObject({ code: 'stripe_away' });
  jest.mocked(initStripe).mockRejectedValueOnce(new Error('native'));
  await expect(openPaySheet('secret_3', false)).rejects.toMatchObject({ code: 'stripe_away' });
  expect(presentPaymentSheet).toHaveBeenCalledTimes(1);
});

test('the bank sends the student back to the same page, not to a page that does not exist', async () => {
  const link = 'bartr://stripe-redirect?payment_intent=1';
  await expect(redirectSystemPath({ path: link, initial: false })).resolves.toBeNull();
  expect(handleURLCallback).toHaveBeenCalledWith(link);
  // The phone closed the app while the bank was open.
  await expect(redirectSystemPath({ path: link, initial: true })).resolves.toBe('/exchanges');
  await expect(redirectSystemPath({ path: 'bartr://items/1', initial: false })).resolves.toBe(
    'bartr://items/1',
  );
});
