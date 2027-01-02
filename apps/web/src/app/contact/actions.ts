'use server';

import { redirect } from 'next/navigation';

import { writeToUs } from '@/lib/backend';
import { isTopic, topicOf } from '@/lib/contact-topics';
import type { FormState } from '@/lib/form-state';
import { isEmail, send, textOf } from '@/lib/send';

export async function sendLetter(before: FormState, data: FormData): Promise<FormState> {
  const sent = textOf(data, 'topic');
  const name = isTopic(sent) ? sent : 'other';
  const { choices, extras, nameIsOptional } = topicOf(name);
  const email = textOf(data, 'email');
  const words = textOf(data, 'message');

  const errors: Record<string, string> = {};
  const details: Record<string, string> = {};
  for (const { label, options } of choices) {
    details[label] = textOf(data, label);
    if (!options.includes(details[label])) errors[label] = 'Please choose one answer.';
  }
  for (const { label, optional } of extras) {
    details[label] = textOf(data, label).slice(0, 200);
    if (!optional && !details[label]) errors[label] = 'Please fill in this field.';
  }
  details.Name = textOf(data, 'name').slice(0, 200);
  if (!nameIsOptional && !details.Name) errors.name = 'Please enter your name.';
  if (!isEmail(email)) {
    errors.email = 'Please enter a complete email, for example name@example.com.';
  }
  if (!words) errors.message = 'Please write a short message.';

  let number = '';
  const refused = await send(before, data, errors, async (key) => {
    ({ number } = await writeToUs(key, {
      topic: name,
      email,
      words: words.slice(0, 1200),
      details,
    }));
  });
  if (refused) return refused;
  redirect(`/contact/sent?topic=${name}&number=${number}`);
}
