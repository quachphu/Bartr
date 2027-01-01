import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { createClient } from '@supabase/supabase-js';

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
