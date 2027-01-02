import 'server-only';

import { contactEmail } from '@bartr/content';

import { BackendError } from './backend';
import { type FormState, needsAttention, notSent } from './form-state';

export const textOf = (data: FormData, name: string): string => {
  const value = data.get(name);
  return typeof value === 'string' ? value.trim() : '';
};
export const isEmail = (text: string) =>
  text.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text);

const problems: Record<string, readonly [title: string, text: string]> = {
  too_many_cases: [
    'We received many messages today',
    `Please write to ${contactEmail}, or try again tomorrow.`,
  ],
  too_many_requests: ['We received many requests today', 'Please try again tomorrow.'],
  too_many_applications: [
    'We received many applications today',
    `Please try again tomorrow, or write to ${contactEmail}.`,
  ],
  resume_invalid: [
    'This file could not be used',
    'Please choose a PDF or Word (DOCX) file of up to 4 MB.',
  ],
  too_fast: [
    'Please wait a moment',
    'We sent a code a short time ago. Please try again in one minute.',
  ],
  wrong_code: [
    'This code is not correct',
    'Please use the 6 numbers from the most recent email. A code is valid for 10 minutes.',
  ],
};
const unknown = [
  'We could not send this',
  `Your answers are still on this page. Please try again, or write to ${contactEmail}.`,
] as const;

/** An idempotency key from the page, so pressing twice sends once. */
const keyPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * Checks the answers, sends them, and explains a refusal. The caller opens the next page afterwards,
 * because a redirect is an exception that must not end in this `catch`.
 */
export async function send(
  before: FormState,
  data: FormData,
  errors: Record<string, string>,
  work: (key: string) => Promise<void>,
): Promise<FormState | null> {
  if (Object.keys(errors).length > 0) return needsAttention(before, errors);
  // People do not see this field. A program that fills in everything does.
  if (textOf(data, 'company-fax') !== '') return notSent(before, ...unknown);
  const key = textOf(data, 'key');
  try {
    await work(keyPattern.test(key) ? key : crypto.randomUUID());
    return null;
  } catch (problem) {
    const word = problem instanceof BackendError ? problem.message : 'unknown';
    // The word is enough to find the cause. The answers of a visitor never go into our logs.
    // eslint-disable-next-line no-console -- this is the log of our own server, where we look for problems
    if (!(word in problems)) console.error(`A form was not sent: ${word}`);
    return notSent(before, ...(problems[word] ?? unknown));
  }
}

/** Only a number that we could have written ourselves. */
export const referenceOf = (value: string | string[] | undefined): string | null =>
  typeof value === 'string' && /^[ACI]-\d{1,10}$/.test(value) ? value : null;
