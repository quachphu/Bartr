import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleWork, type Job } from '../worker/handler.ts';

const secret = 'a-made-up-worker-secret-of-32-letters';
const call = (given: string | null = `Bearer ${secret}`, method = 'POST') =>
  new Request('https://example.com', { method, headers: given ? { authorization: given } : {} });

/** A small list of jobs that behaves like the database. */
function office(waiting: Job[]) {
  const finished: [number, number, string | null][] = [];
  let planned = 0;
  return {
    finished,
    planned: () => planned,
    parts: {
      secret,
      plan: async () => void (planned += 1),
      claim: async (most: number) => waiting.splice(0, most),
      finish: async (id: number, attempt: number, problem: string | null) =>
        void finished.push([id, attempt, problem]),
    },
  };
}
const job = (id: number, payload: Job['payload'] = { account: 'acct_1' }): Job => ({
  id,
  kind: 'read_seller',
  try: 1,
  payload,
});

test('only our own clock can start the worker', async () => {
  const { parts, planned } = office([job(1)]);
  const work = { read_seller: async () => undefined };
  for (const given of [null, 'Bearer wrong', secret, 'Bearer ', `Bearer ${secret}x`]) {
    assert.equal((await handleWork(call(given), { ...parts, work })).status, 401);
  }
  assert.equal((await handleWork(call(undefined, 'GET'), { ...parts, work })).status, 405);
  assert.equal(planned(), 0);
});

test('a short secret is a mistake of the setup, so nothing runs', async () => {
  const { parts } = office([]);
  const answer = handleWork(call('Bearer short'), { ...parts, secret: 'short', work: {} });
  await assert.rejects(answer, /WORKER_SECRET/);
});

test('it plans, then does all the work that waits', async () => {
  const { parts, finished, planned } = office([job(1), job(2), job(3)]);
  const seen: unknown[] = [];
  const work = { read_seller: async (payload: Job['payload']) => void seen.push(payload.account) };
  const answer = await handleWork(call(), { ...parts, work });
  assert.deepEqual(await answer.json(), { done: 3, problems: 0 });
  assert.equal(planned(), 1);
  assert.equal(seen.length, 3);
  assert.deepEqual(finished.sort(), [
    [1, 1, null],
    [2, 1, null],
    [3, 1, null],
  ]);
});

test('one problem does not stop the others, and no long text is saved', async () => {
  const { parts, finished } = office([job(1), job(2), job(3)]);
  const work = {
    read_seller: async ({}: Job['payload']) => {
      const turn = finished.length + started++;
      if (turn === 0) throw new Error('No such account: maya@example.edu');
      if (turn === 1) throw new Error('stripe_away');
    },
  };
  let started = 0;
  const answer = await handleWork(call(), { ...parts, work });
  assert.deepEqual(await answer.json(), { done: 1, problems: 2 });
  assert.deepEqual(
    finished.map(([, , problem]) => problem).sort(),
    [null, 'stripe_away', 'unknown'].sort(),
  );
});

test('a kind that this version does not know waits for the next version', async () => {
  const { parts, finished } = office([{ ...job(1), kind: 'from_the_future' }]);
  await handleWork(call(), { ...parts, work: {} });
  assert.deepEqual(finished, [[1, 1, 'unknown_job']]);
});

test('it stops before the function is ended from outside', async () => {
  const { parts } = office(Array.from({ length: 100 }, (_, id) => job(id)));
  let time = 0;
  const work = { read_seller: async () => void (time += 3_000) };
  const answer = await handleWork(call(), { ...parts, work, now: () => time });
  const { done } = (await answer.json()) as { done: number };
  assert.ok(done >= 10 && done <= 20, String(done));
});
