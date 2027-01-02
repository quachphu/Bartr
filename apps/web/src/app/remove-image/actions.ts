'use server';

import { redirect } from 'next/navigation';

import { askToRemoveImage } from '@/lib/backend';
import type { FormState } from '@/lib/form-state';
import { send, textOf } from '@/lib/send';

export async function sendImageRequest(before: FormState, data: FormData): Promise<FormState> {
  const where = textOf(data, 'where');
  const contact = textOf(data, 'contact');
  const signature = textOf(data, 'signature');

  const errors: Record<string, string> = {};
  if (!where) errors.where = 'Please tell us where it is so that we can find it.';
  if (contact.length < 3) errors.contact = 'Please enter an email address or a phone number.';
  if (textOf(data, 'true') !== 'yes') {
    errors.true = 'Please confirm this sentence. The law asks us for it.';
  }
  if (signature.length < 2) errors.signature = 'Please type your full name.';

  let number = '';
  const refused = await send(before, data, errors, async (key) => {
    ({ number } = await askToRemoveImage(key, {
      where: where.slice(0, 2000),
      contact: contact.slice(0, 200),
      mayBeMinor: textOf(data, 'minor') === 'yes',
      signature: signature.slice(0, 100),
    }));
  });
  if (refused) return refused;
  redirect(`/remove-image/sent?number=${number}`);
}
