'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { BackendError, deleteAccount, sendCode } from '@/lib/backend';
import type { FormState } from '@/lib/form-state';
import { isEmail, send, textOf } from '@/lib/send';

/** The email never stands in the address of a page. This cookie lives as long as the code. */
const cookie = {
  name: 'delete-account-email',
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/delete-account',
} as const;

export async function askForCode(before: FormState, data: FormData): Promise<FormState> {
  const email = textOf(data, 'email').toLowerCase();
  const errors: Record<string, string> = {};
  if (!isEmail(email) || !email.endsWith('.edu')) {
    errors.email = 'Please use the school email address of your account.';
  }
  if (textOf(data, 'understood') !== 'yes') errors.understood = 'Please confirm this first.';
  const refused = await send(before, data, errors, () => sendCode(email));
  if (refused) return refused;
  (await cookies()).set({ ...cookie, value: email, maxAge: 600 });
  redirect('/delete-account/code');
}

export async function deleteWithCode(before: FormState, data: FormData): Promise<FormState> {
  const store = await cookies();
  const email = store.get(cookie.name)?.value;
  if (!email) redirect('/delete-account');
  const code = textOf(data, 'code').replace(/\s/g, '');
  const errors: Record<string, string> = {};
  if (!/^\d{6}$/.test(code)) errors.code = 'Please enter the 6 numbers from the email.';
  let isOpen = false;
  const refused = await send(before, data, errors, async () => {
    try {
      await deleteAccount(email, code);
    } catch (problem) {
      isOpen = problem instanceof BackendError && problem.message === 'exchanges_open';
      if (!isOpen) throw problem;
    }
  });
  if (refused) return refused;
  store.delete({ name: cookie.name, path: cookie.path });
  redirect(isOpen ? '/delete-account/open' : '/delete-account/done');
}
