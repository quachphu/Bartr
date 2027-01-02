import { act, render, screen, userEvent } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { AccountDraftProvider } from '@/features/account/account-draft';
import { AgeScreen, NotYetScreen } from '@/features/account/age-screen';
import { AgreeScreen } from '@/features/account/agree-screen';
import { JoinCodeScreen, LogInCodeScreen } from '@/features/account/code-screens';
import { EmailScreen } from '@/features/account/email-screen';
import { NameScreen } from '@/features/account/name-screen';
import { UsernameScreen } from '@/features/account/username-screen';
import * as backend from '@/lib/backend';
import { createQueryClient } from '@/lib/queries';
import * as signIn from '@/lib/sign-in';
import { askStoreAge } from '@/lib/store-age';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissAll: jest.fn(),
    canGoBack: () => true,
    canDismiss: () => true,
  },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('@/lib/store-age', () => ({ askStoreAge: jest.fn(async () => 'unknown') }));
jest.mock('@/lib/sign-in', () => ({
  codeLifeMs: 600_000,
  sendCode: jest.fn(async () => undefined),
  checkCode: jest.fn(async () => undefined),
  isLoggedIn: jest.fn(async () => false),
}));
jest.mock('@/lib/backend', () => ({
  ...jest.requireActual('@/lib/backend'),
  getStart: jest.fn(),
  getMe: jest.fn(),
  join: jest.fn(),
  getUsernameState: jest.fn(async () => 'available'),
  getUsernameIdeas: jest.fn(async () => ['maya.wears', 'mayas.closet']),
}));

const start: backend.Start = {
  apps: {
    ios: { oldest: '0.0.0', store_url: null },
    android: { oldest: '0.0.0', store_url: null },
  },
  switches: { paid_deals: false, borrowing: false, new_sellers: false, ai_drafts: false },
  prices: null,
  policies: { terms: '3', guidelines: '2', privacy: '5' },
  campuses: [{ name: 'First', is_open: true, email_endings: ['student.first.edu'] }],
};
const user = userEvent.setup();
const client = createQueryClient();
afterEach(() => client.clear());

async function show(content: ReactNode, draft = {}) {
  await render(
    <QueryClientProvider client={client}>
      <AccountDraftProvider start={draft}>{content}</AccountDraftProvider>
    </QueryClientProvider>,
  );
}
const press = (name: string) => user.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(backend.getStart).mockResolvedValue(start);
});

test('the age question needs an answer, and each answer has its own way', async () => {
  await show(<AgeScreen />);
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();

  await user.press(screen.getByRole('radio', { name: 'I am under 18' }));
  await press('Continue');
  expect(router.push).toHaveBeenLastCalledWith('/join/not-yet');

  await user.press(screen.getByRole('radio', { name: 'I am 18 or older' }));
  await press('Continue');
  expect(router.push).toHaveBeenLastCalledWith('/join/email');
});

test.each(['under', 'verify'] as const)(
  'the store says "%s", and no account begins',
  async (age) => {
    jest.mocked(askStoreAge).mockResolvedValueOnce(age);
    await show(<AgeScreen />);
    await user.press(screen.getByRole('radio', { name: 'I am 18 or older' }));
    await press('Continue');
    expect(router.push).toHaveBeenLastCalledWith(`/join/not-yet?store=${age}`);

    jest.mocked(useLocalSearchParams).mockReturnValueOnce({ store: age });
    await show(<NotYetScreen />);
    expect(screen.getByText(/We have not saved any information about you/)).toBeVisible();
    expect(screen.queryByText('Thank you for your honesty')).toBeNull();
  },
);

test('a personal email is explained and no code is sent', async () => {
  await show(<EmailScreen purpose="join" />);
  await user.type(await screen.findByLabelText('School email'), 'maya@mail.example');
  await press('Send code');

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Please use your school email. It ends in student.first.edu.',
  );
  expect(signIn.sendCode).not.toHaveBeenCalled();
});

test('another school can look around', async () => {
  await show(<EmailScreen purpose="join" />);
  await user.type(await screen.findByLabelText('School email'), 'maya@second.edu');
  await press('Send code');

  expect(screen.getByText('BARTR is not available at your school yet')).toBeOnTheScreen();
  await press('Browse items');
  expect(router.replace).toHaveBeenCalledWith('/home');
});

test('a school email gets a code', async () => {
  await show(<EmailScreen purpose="join" />);
  await user.type(await screen.findByLabelText('School email'), 'maya@student.first.edu');
  await press('Send code');

  expect(signIn.sendCode).toHaveBeenCalledWith('maya@student.first.edu');
  expect(router.push).toHaveBeenCalledWith('/join/code');
});

const waiting = { email: 'maya@student.first.edu', sentAt: Date.now() };

test('a wrong code counts down, and the fifth one asks for a new code', async () => {
  jest.mocked(signIn.checkCode).mockRejectedValue(new backend.BackendError('wrong_code'));
  await show(<JoinCodeScreen />, waiting);
  const field = screen.getByLabelText('6-digit code');

  for (const left of ['4 attempts', '3 attempts', '2 attempts', '1 attempt']) {
    await user.clear(field);
    await user.type(field, '482913');
    await press('Continue');
    expect(screen.getByRole('alert')).toHaveTextContent(`You have ${left} left.`, { exact: false });
  }
  await user.clear(field);
  await user.type(field, '482913');
  await press('Continue');
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  await press('Send a new code');
  expect(signIn.sendCode).toHaveBeenCalledWith(waiting.email);
});

test('an old code is called expired', async () => {
  jest.mocked(signIn.checkCode).mockRejectedValue(new backend.BackendError('wrong_code'));
  await show(<JoinCodeScreen />, { ...waiting, sentAt: Date.now() - 601_000 });
  await user.type(screen.getByLabelText('6-digit code'), '482913');
  await press('Continue');

  expect(screen.getByRole('alert')).toHaveTextContent(/This code has expired/);
});

test.each([
  ['new', '/login/new'],
  ['promises', '/join/promises'],
  ['active', '/home'],
] as const)('after the right code, an account that is %s goes to %s', async (state, place) => {
  jest.mocked(signIn.checkCode).mockResolvedValue(undefined);
  jest.mocked(signIn.isLoggedIn).mockResolvedValue(true);
  jest.mocked(backend.getMe).mockResolvedValue({ state } as backend.Me);
  await show(<LogInCodeScreen />, waiting);
  await user.type(screen.getByLabelText('6-digit code'), '482913');
  await user.press(screen.getByRole('checkbox', { name: 'Stay logged in on this phone' }));
  await press('Log in');

  expect(signIn.checkCode).toHaveBeenCalledWith(waiting.email, '482913', false);
  expect(router.replace).toHaveBeenLastCalledWith(place);
});

test('a missing name is shown at the field', async () => {
  await show(<NameScreen />);
  await user.type(screen.getByLabelText('Legal last name'), 'Example');
  await press('Continue');

  expect(screen.getByRole('alert')).toHaveTextContent('Please enter your legal first name.');
  expect(router.push).not.toHaveBeenCalled();
});

test('a username that is free can be used, and ideas can be pressed', async () => {
  await show(<UsernameScreen />, { firstName: 'Maya' });
  await user.press(await screen.findByRole('radio', { name: '@maya.wears' }));
  expect(await screen.findByText('This username is available.')).toBeOnTheScreen();
  await press('Continue');

  expect(router.push).toHaveBeenCalledWith('/join/agree');
});

test('a taken username is explained', async () => {
  jest.mocked(backend.getUsernameState).mockResolvedValue('taken');
  await show(<UsernameScreen />, { firstName: 'Maya' });
  await user.type(screen.getByLabelText('Username'), 'maya');
  await press('Continue');

  expect(await screen.findByRole('alert')).toHaveTextContent(/not available/);
  expect(router.push).not.toHaveBeenCalled();
});

const ready = { over18: true, firstName: 'Maya', lastName: 'Example', username: 'maya.wears' };
const agreeToAll = async () => {
  for (const box of [
    'I agree to the Terms of Service',
    'I agree to the Community Guidelines',
    'I have read the Privacy Policy',
  ]) {
    await user.press(await screen.findByRole('checkbox', { name: box }));
  }
};

test('nothing is created before every required box is checked', async () => {
  await show(<AgreeScreen />, ready);
  await screen.findByRole('checkbox', { name: 'I agree to the Terms of Service' });
  await press('Create my account');

  expect(screen.getByRole('alert')).toHaveTextContent(/three required boxes/);
  expect(backend.join).not.toHaveBeenCalled();
});

test('the account is created with the versions that the student saw', async () => {
  jest.mocked(backend.join).mockResolvedValue({ state: 'promises' } as backend.Me);
  await show(<AgreeScreen />, ready);
  await agreeToAll();
  await press('Create my account');

  expect(backend.join).toHaveBeenCalledWith({
    over_18: true,
    first_name: 'Maya',
    last_name: 'Example',
    preferred_name: '',
    username: 'maya.wears',
    terms: '3',
    guidelines: '2',
    privacy: '5',
    news: false,
  });
  expect(router.replace).toHaveBeenCalledWith('/join/promises');
});

test('a username that was taken in the last minute goes back to that question', async () => {
  jest.mocked(backend.join).mockRejectedValue(new backend.BackendError('username_taken'));
  await show(<AgreeScreen />, ready);
  await agreeToAll();
  await press('Create my account');

  expect(screen.getByRole('alert')).toHaveTextContent(/username/i);
  await press('Choose another username');
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('without published policies nobody can join, and the screen says so', async () => {
  jest.mocked(backend.getStart).mockResolvedValue({ ...start, policies: null });
  await show(<AgreeScreen />, ready);

  expect(await screen.findByText('New accounts are not open yet')).toBeOnTheScreen();
  await act(async () => undefined);
  expect(screen.queryByRole('button', { name: 'Create my account' })).toBeNull();
});
