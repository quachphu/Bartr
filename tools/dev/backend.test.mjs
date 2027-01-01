import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { createClient } from '@supabase/supabase-js';

import { jpeg } from '../../supabase/functions/tests/jpeg.ts';
import { startBackend } from './backend.mjs';

let backend;
const codes = new Map();
const phone = () =>
  createClient(backend.url, 'practice-key', {
    db: { schema: 'api' },
    auth: { persistSession: false, autoRefreshToken: false },
  });

before(async () => {
  backend = await startBackend({ port: 0, onCode: (email, code) => codes.set(email, code) });
});
after(() => backend.close());

test('a guest gets the start details and nothing else', async () => {
  const guest = phone();
  const start = await guest.rpc('start_v1');
  assert.equal(start.error, null);
  assert.equal(start.data.switches.paid_deals, false);

  const me = await guest.rpc('me_v1');
  assert.equal(me.status, 401);
});

test('a personal email gets no code', async () => {
  const { error } = await phone().auth.signInWithOtp({ email: 'someone@mail.example' });
  assert.equal(error.message, 'not_a_school_email');
  assert.equal(codes.size, 0);
});

test('a student joins with the code, and a wrong code opens nothing', async () => {
  const student = phone();
  const email = 'maya@student.csulb.edu';
  assert.equal((await student.auth.signInWithOtp({ email })).error, null);

  const wrong = codes.get(email) === '000000' ? '111111' : '000000';
  const refused = await student.auth.verifyOtp({ email, token: wrong, type: 'email' });
  assert.equal(refused.error.code, 'otp_expired');

  const opened = await student.auth.verifyOtp({ email, token: codes.get(email), type: 'email' });
  assert.equal(opened.error, null);
  assert.deepEqual((await student.rpc('me_v1')).data, { state: 'new' });

  const details = {
    over_18: true,
    first_name: 'Maya',
    last_name: 'Example',
    preferred_name: '',
    username: 'maya.wears',
    terms: 'draft',
    guidelines: 'draft',
    privacy: 'draft',
    news: false,
  };
  const bad = await student.rpc('join_v1', { p_details: { ...details, over_18: false } });
  assert.equal(bad.error.message, 'must_be_18');
  const joined = await student.rpc('join_v1', { p_details: details });
  assert.equal(joined.data.state, 'promises');

  const again = phone();
  const reused = await again.auth.verifyOtp({ email, token: codes.get(email), type: 'email' });
  assert.ok(reused.error, 'a code works once');
});

test('a student photographs, drafts and publishes an item, and a guest sees it', async () => {
  const student = phone();
  const email = 'ana@student.csulb.edu';
  await student.auth.signInWithOtp({ email });
  await student.auth.verifyOtp({ email, token: codes.get(email), type: 'email' });
  const policy = 'draft';
  const details = { over_18: true, first_name: 'Ana', last_name: 'Example', username: 'ana.wears' };
  await student.rpc('join_v1', {
    p_details: { ...details, terms: policy, guidelines: policy, privacy: policy },
  });
  await student.rpc('accept_promises_v1');

  const picture = jpeg({ hidden: true });
  const photos = [];
  for (const part of ['front', 'back']) {
    const { data, error } = await student.functions.invoke('listing-photos', {
      body: picture.buffer,
    });
    assert.equal(error, null);
    photos.push({ id: data.id, part });
  }

  await student.rpc('allow_ai_v1', { p_allowed: true });
  const { data: answer } = await student.functions.invoke('listing-draft', {
    body: {
      key: crypto.randomUUID(),
      photos: { front: Buffer.from(picture).toString('base64') },
    },
  });
  assert.equal(answer.draft.title, 'Navy wool blazer');
  assert.equal(answer.draft.size, null);

  const { title, type, color, description } = answer.draft;
  const published = await student.rpc('publish_item_v1', {
    p_key: crypto.randomUUID(),
    p_item: {
      ...{ title, type, color, description, photos, size: 'L', condition: 'Good' },
      swap: { kinds: ['Anything'], sizes: ['Any size'], wish: '' },
      is_mine_and_genuine: true,
    },
  });
  assert.equal(published.error, null);

  const guest = phone();
  const { data: feed } = await guest.rpc('feed_v2');
  assert.deepEqual(
    feed.items.map((item) => item.photo),
    [photos[0].id],
  );
  const { publicUrl } = guest.storage
    .from('listing-photos')
    .getPublicUrl(`${photos[0].id}.jpg`).data;
  const file = new Uint8Array(await (await fetch(publicUrl)).arrayBuffer());
  assert.deepEqual(file, jpeg());
});
