'use server';

import { redirect } from 'next/navigation';

import { requestCampus } from '@/lib/backend';
import type { FormState } from '@/lib/form-state';
import { isEmail, send, textOf } from '@/lib/send';

export async function sendCampusRequest(before: FormState, data: FormData): Promise<FormState> {
  const school = textOf(data, 'school');
  const email = textOf(data, 'email');
  const errors: Record<string, string> = {};
  if (school.length < 2) errors.school = 'Please enter the name of your university.';
  if (!isEmail(email)) {
    errors.email = 'Please enter a complete email, for example name@university.edu.';
  }
  const refused = await send(before, data, errors, async (key) => {
    await requestCampus(key, school.slice(0, 200), email, textOf(data, 'help') === 'yes');
  });
  if (refused) return refused;
  redirect('/campuses/request/sent');
}
