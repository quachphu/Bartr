import { createClient } from '@supabase/supabase-js';

import { backendPort, helperPort } from './ports.mjs';

const ask = async (path: string, values: Record<string, string>): Promise<unknown> =>
  (
    await fetch(
      `http://127.0.0.1:${String(helperPort)}/${path}?${String(new URLSearchParams(values))}`,
    )
  ).json();

export const codeFor = (email: string) => ask('code', { email }) as Promise<string | null>;
/** What our team sees in the database. */
export const rows = (sql: string) => ask('rows', { sql }) as Promise<Record<string, unknown>[]>;

let count = 0;
export const newEmail = () => {
  count += 1;
  return `kim${String(process.pid)}x${String(Date.now())}x${String(count)}@student.csulb.edu`;
};

/** Somebody who joined in the phone app before. */
export async function newAccount(): Promise<string> {
  const email = newEmail();
  const { auth } = createClient(`http://127.0.0.1:${String(backendPort)}`, 'practice-key', {
    auth: { persistSession: false },
  });
  await auth.signInWithOtp({ email });
  const { error } = await auth.verifyOtp({
    email,
    token: (await codeFor(email)) ?? '',
    type: 'email',
  });
  if (error) throw error;
  return email;
}
