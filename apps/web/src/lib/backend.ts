import 'server-only';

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

async function call<Answer>(name: string, values: Record<string, unknown>): Promise<Answer> {
  const { data, error } = await connect().rpc(name, values);
  if (error) throw new BackendError(error.code === 'P0001' ? error.message : 'unknown');
  return data as Answer;
}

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

export async function deleteAccount(email: string, code: string): Promise<void> {
  const { error } = await connect().functions.invoke('delete-account', { body: { email, code } });
  if (!error) return;
  const response: unknown = (error as { context?: unknown }).context;
  const body: unknown =
    response instanceof Response ? await response.json().catch(() => null) : null;
  const word = (body as { error?: unknown } | null)?.error;
  throw new BackendError(typeof word === 'string' ? word : 'unknown');
}
