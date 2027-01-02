import 'server-only';

import type { ItemFacts } from '@bartr/content';
import { createClient } from '@supabase/supabase-js';

/** Long enough for a slow evening, short enough that nobody thinks the page is broken. */
const longestWait = 10_000;

/** The reason is one short word of our database, for example `too_many_cases`. */
export class BackendError extends Error {}

/**
 * Only our own server talks to the backend, with the public key. So no other website can use these
 * doors from a browser, and the page needs no exception in its security rules.
 */
function connect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new BackendError('not_connected');
  return createClient(url, key, {
    db: { schema: 'api' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: 'no-store', signal: AbortSignal.timeout(longestWait) }),
    },
  });
}

/** A refusal of a server function is one short word, like a refusal of the database. */
async function callFunction<Answer>(name: string, body: FormData | object): Promise<Answer> {
  const { data, error } = await connect().functions.invoke(name, { body });
  if (!error) return data as Answer;
  const response: unknown = (error as { context?: unknown }).context;
  const answer: unknown =
    response instanceof Response ? await response.json().catch(() => null) : null;
  const word = (answer as { error?: unknown } | null)?.error;
  throw new BackendError(typeof word === 'string' ? word : 'unknown');
}

async function call<Answer>(name: string, values: Record<string, unknown>): Promise<Answer> {
  const { data, error } = await connect().rpc(name, values);
  if (error) throw new BackendError(error.code === 'P0001' ? error.message : 'unknown');
  return data as Answer;
}

export type SharedItem = ItemFacts & {
  readonly title: string;
  readonly photos: readonly { readonly id: string }[];
  readonly lend: { readonly hours: number } | null;
};

/** What a guest may see. `null` when it is gone, paused, or was never there. */
export async function getItem(id: string): Promise<SharedItem | null> {
  try {
    return await call<SharedItem>('item_v1', { p_item_id: id });
  } catch (problem) {
    if (problem instanceof BackendError && problem.message === 'not_found') return null;
    throw problem;
  }
}

/** The photos of published items are public. */
export const photoAddress = (id: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/listing-photos/${id}.jpg`;

type Letter = { topic: string; email: string; words: string; details: Record<string, string> };

export const writeToUs = (key: string, { topic, email, words, details }: Letter) =>
  call<{ number: string }>('write_to_us_v1', {
    p_key: key,
    p_topic: topic,
    p_email: email,
    p_words: words,
    p_details: details,
  });

type ImageRequest = { where: string; contact: string; mayBeMinor: boolean; signature: string };

export const askToRemoveImage = (key: string, request: ImageRequest) =>
  call<{ number: string }>('image_request_v1', {
    p_key: key,
    p_where: request.where,
    p_contact: request.contact,
    p_may_be_minor: request.mayBeMinor,
    p_signature: request.signature,
    p_is_true: true,
  });

export const requestCampus = (key: string, school: string, email: string, wantsToHelp: boolean) =>
  call<boolean>('campus_request_v1', {
    p_key: key,
    p_school: school,
    p_email: email,
    p_wants_to_help: wantsToHelp,
  });

/** Sends a code only to an address that has an account. The visitor never learns if it has one. */
export async function sendCode(email: string): Promise<void> {
  const { error } = await connect().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (!error || error.code === 'otp_disabled') return;
  throw new BackendError(error.status === 429 ? 'too_fast' : 'unknown');
}

export const deleteAccount = (email: string, code: string) =>
  callFunction<unknown>('delete-account', { email, code });

type Application = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  link: string;
  question: string;
  answer: string;
  place: string;
  start: string;
  isAdult: string;
  mayWork: string;
  mayContact: boolean;
};

export function applyForRole(key: string, role: string, given: Application, resume: File) {
  const form = new FormData();
  form.set('key', key);
  form.set(
    'application',
    JSON.stringify({
      role,
      first_name: given.firstName,
      last_name: given.lastName,
      email: given.email,
      phone: given.phone,
      link: given.link,
      question: given.question,
      answer: given.answer,
      place: given.place,
      start_on: given.start,
      is_adult: given.isAdult === 'Yes',
      may_work_in_us: given.mayWork === 'Yes',
      may_contact: given.mayContact,
    }),
  );
  form.set('resume', resume);
  return callFunction<{ number: string }>('applications', form);
}
