'use server';

import { redirect } from 'next/navigation';

import { readApplication } from '@/lib/application';
import { applyForRole } from '@/lib/backend';
import type { FormState } from '@/lib/form-state';
import { isRole } from '@/lib/roles';
import { send, textOf } from '@/lib/send';

export async function sendApplication(before: FormState, data: FormData): Promise<FormState> {
  const sent = textOf(data, 'role');
  const role = isRole(sent) ? sent : 'future';
  const { answers, errors } = readApplication(role, data);
  const { resume, ...words } = answers;

  let number = '';
  const refused = await send(before, data, errors, async (key) => {
    if (resume) ({ number } = await applyForRole(key, role, words, resume));
  });
  if (refused) return refused;
  redirect(`/careers/sent?number=${number}`);
}
