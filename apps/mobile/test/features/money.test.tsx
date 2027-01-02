import { act, render } from '@testing-library/react-native';

import { afterWorkingDays, checkWords } from '@/features/money/check-words';
import { StripeForm } from '@/features/money/stripe-form';
import * as backend from '@/lib/backend';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/backend', () => ({
  ...jest.requireActual('@/lib/backend'),
  openEarningsForm: jest.fn(),
}));
const mockSetup: { connect?: { fetchClientSecret: () => Promise<string> }; form?: FormProps } = {};
type FormProps = {
  collectionOptions: object;
  onExit: () => void;
  onLoadError: (problem: { error: { type: string } }) => void;
};
// Stripe's part is native code, so a test sees only what we give to it.
jest.mock('@stripe/stripe-react-native', () => ({
  loadConnectAndInitialize: (given: typeof mockSetup.connect) => (mockSetup.connect = given),
  ConnectComponentsProvider: ({ children }: { children: unknown }) => children,
  ConnectAccountOnboarding: (given: FormProps) => {
    mockSetup.form = given;
    return null;
  },
}));

const monday = new Date(2027, 3, 5, 10, 24).getTime();
const hour = 3_600_000;

test('the waiting page promises no exact time, and says more when it takes longer', () => {
  const since = new Date(monday).toISOString();

  expect(checkWords(since, monday + 60_000)).toMatchObject({ phase: 'new', sent: 'Just now' });
  expect(checkWords(since, monday + 3 * hour)).toEqual({
    phase: 'day',
    sent: 'Today, 10:24 AM',
    until: 'Usually finished by tomorrow, 10:24 AM',
  });
  expect(checkWords(since, monday + 20 * hour)).toMatchObject({
    sent: 'Yesterday, 10:24 AM',
    until: 'Usually finished by today, 10:24 AM',
  });
  expect(checkWords(since, monday + 30 * hour)).toEqual({
    phase: 'days',
    sent: 'Monday, April 5',
    until: 'Usually 3 to 5 business days, until Monday, April 12',
  });
});

test('a weekend is not a business day', () => {
  const friday = new Date(2027, 3, 9);
  expect(afterWorkingDays(friday, 1).getDay()).toBe(1);
});

test('Stripe’s form asks for everything at once and gets a new secret each time', async () => {
  const openForm = jest.mocked(backend.openEarningsForm);
  const onExit = jest.fn();
  const onProblem = jest.fn();
  await render(<StripeForm onExit={onExit} onProblem={onProblem} />);

  expect(mockSetup.form?.collectionOptions).toEqual({ fields: 'eventually_due' });
  openForm.mockResolvedValueOnce('secret_1').mockResolvedValueOnce('secret_2');
  await expect(mockSetup.connect?.fetchClientSecret()).resolves.toBe('secret_1');
  await expect(mockSetup.connect?.fetchClientSecret()).resolves.toBe('secret_2');
  mockSetup.form?.onExit();
  expect(onExit).toHaveBeenCalled();
});

test('a problem with the form becomes one of our words', async () => {
  const onProblem = jest.fn();
  await render(<StripeForm onExit={jest.fn()} onProblem={onProblem} />);

  const closed = new backend.BackendError('earnings_closed');
  jest.mocked(backend.openEarningsForm).mockRejectedValueOnce(closed);
  await expect(mockSetup.connect?.fetchClientSecret()).rejects.toBe(closed);
  expect(onProblem).toHaveBeenLastCalledWith(closed);

  await act(() => mockSetup.form?.onLoadError({ error: { type: 'api_connection_error' } }));
  expect(onProblem.mock.lastCall?.[0]).toMatchObject({ code: 'offline' });
  await act(() => mockSetup.form?.onLoadError({ error: { type: 'invalid_request_error' } }));
  expect(onProblem.mock.lastCall?.[0]).toMatchObject({ code: 'stripe_away' });
});
