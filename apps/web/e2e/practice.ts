import { openAsBlob } from 'node:fs';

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
async function newStudent() {
  const email = newEmail();
  const student = createClient(`http://127.0.0.1:${String(backendPort)}`, 'practice-key', {
    db: { schema: 'api' },
    auth: { persistSession: false },
  });
  await student.auth.signInWithOtp({ email });
  const { error } = await student.auth.verifyOtp({
    email,
    token: (await codeFor(email)) ?? '',
    type: 'email',
  });
  if (error) throw error;
  return { email, student };
}
export const newAccount = async () => (await newStudent()).email;

/** Only letters. Many digits look like a phone number, and a username must not hold one. */
const letters = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) =>
    String.fromCharCode(97 + (byte % 26)),
  ).join('');

/** An item that somebody listed in the phone app, and the door to change it. */
export async function newItem(ways: object) {
  const { student } = await newStudent();
  const answer = async (wait: PromiseLike<{ data: unknown; error: unknown }>) => {
    const { data, error } = await wait;
    if (error) throw error;
    return data;
  };
  const draft = { terms: 'draft', guidelines: 'draft', privacy: 'draft' };
  const names = {
    first_name: 'Priya',
    last_name: 'Example',
    username: `priya.${letters()}`,
  };
  await answer(
    student.rpc('join_v1', { p_details: { over_18: true, news: false, ...names, ...draft } }),
  );
  await answer(student.rpc('accept_promises_v1'));
  for (const name of ['connect-session', 'earnings-check'])
    await answer(student.functions.invoke(name, { body: {} }));
  const body = await openAsBlob('../mobile/assets/photos/camel-coat.jpg', { type: 'image/jpeg' });
  const photos = [];
  for (const part of ['front', 'back']) {
    const photo = (await answer(student.functions.invoke('listing-photos', { body }))) as {
      id: string;
    };
    photos.push({ id: photo.id, part });
  }
  const { id } = (await answer(
    student.rpc('publish_item_v1', {
      p_key: crypto.randomUUID(),
      p_item: {
        ...{ title: 'Camel wool coat', type: 'Coat', size: 'S', size_is_estimate: false },
        ...{ measurements: { width: 19, length: 42 }, color: 'Brown', material: 'Wool' },
        ...{ brand: null, condition: 'Like new', is_mine_and_genuine: true, photos },
        ...{ description: 'Ask for Priya near the library.', swap: null, ...ways },
      },
    }),
  )) as { id: string };
  return {
    id,
    remove: () => answer(student.rpc('remove_item_v1', { p_item_id: id, p_why: 'keep' })),
  };
}
