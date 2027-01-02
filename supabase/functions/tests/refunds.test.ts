import assert from 'node:assert/strict';
import { test } from 'node:test';

import Stripe from 'stripe';

import { balanceOf, disputeFactsOf } from '../_shared/stripe.ts';
import { tasks } from '../worker/tasks.ts';

type Call = [string, ...unknown[]];

/** Our database and Stripe, as two lists of what was asked. */
function office(
  doors: Record<string, unknown> = {},
  stripeDoes: Record<string, (...all: unknown[]) => unknown> = {},
) {
  const calls: Call[] = [];
  const stripeCalls: Call[] = [];
  const at =
    (name: string, answer: unknown) =>
    async (...all: unknown[]) => {
      stripeCalls.push([name, ...all]);
      return stripeDoes[name] ? stripeDoes[name](...all) : answer;
    };
  const refund = { id: 're_1', status: 'pending', metadata: { refund: 'r1' } };
  const stripe = {
    refunds: { create: at('refund', refund), retrieve: at('read', refund) },
    transfers: { createReversal: at('back', { id: 'trr_1' }) },
    disputes: { retrieve: at('dispute', dispute()) },
    balance: { retrieve: at('balance', { available: [usd(500)], pending: [usd(300)] }) },
  } as unknown as Stripe;
  const ask = async <Answer>(name: string, values: Record<string, unknown>) => {
    calls.push([name, values]);
    const answer = doors[name];
    return (typeof answer === 'function' ? (answer as () => unknown)() : answer) as Answer;
  };
  return { calls, stripeCalls, names: () => calls.map(([name]) => name), work: tasks(stripe, ask) };
}
const usd = (amount: number) => ({ amount, currency: 'usd' });
const dispute = (changes: object = {}) =>
  ({
    id: 'dp_1',
    payment_intent: 'pi_1',
    status: 'needs_response',
    reason: 'product_not_received',
    evidence_details: { due_by: 1_800_000_000 },
    balance_transactions: [{ amount: -4280, fee: 1500 }],
    ...changes,
  }) as unknown as Stripe.Dispute;
const no = (code: string) => () => {
  throw new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    message: 'A long text',
    code,
    statusCode: 400,
  } as never);
};
const silence = () => {
  throw new Stripe.errors.StripeConnectionError({ message: 'no answer' } as never);
};
const factsOfCall = (call?: Call) => (call?.[1] as { p_facts: unknown }).p_facts;

const refund = {
  id: 'r1',
  state: 'waiting',
  stripe_id: null,
  intent: 'pi_1',
  cents: 4280,
  refusals: 0,
};
test('a refund goes to the same card, once, and we save what Stripe says', async () => {
  const { calls, stripeCalls, work } = office({ refund_to_send_v1: refund });
  await work.send_refund({ refund: 'r1' });
  assert.deepEqual(stripeCalls, [
    [
      'refund',
      { payment_intent: 'pi_1', amount: 4280, metadata: { refund: 'r1' } },
      { idempotencyKey: 'refund:r1:0' },
    ],
  ]);
  assert.equal(calls.at(-1)?.[0], 'update_refund_v1');
  assert.deepEqual(factsOfCall(calls.at(-1)), {
    stripe_id: 're_1',
    refund: 'r1',
    status: 'pending',
    why: null,
  });
  const sent = office({ refund_to_send_v1: { ...refund, state: 'sent', stripe_id: 're_1' } });
  await sent.work.send_refund({ refund: 'r1' });
  assert.deepEqual(sent.stripeCalls, [], 'and never again');
});

test('a clear "no" to a refund gives the next try a new key. Silence never does', async () => {
  const refused = office({ refund_to_send_v1: refund }, { refund: no('charge_disputed') });
  await assert.rejects(refused.work.send_refund({ refund: 'r1' }), /^Error: stripe_refused$/);
  assert.deepEqual(refused.calls.at(-1), ['stripe_refused_v1', { p_what: 'refund', p_id: 'r1' }]);
  const silent = office({ refund_to_send_v1: refund }, { refund: silence });
  await assert.rejects(silent.work.send_refund({ refund: 'r1' }));
  assert.deepEqual(silent.names(), ['refund_to_send_v1']);
});

test('a bank that sends the refund back: the facts say so', async () => {
  const back = { id: 're_1', status: 'failed', metadata: {}, failure_reason: 'declined' };
  const { calls, work } = office({}, { read: () => back });
  await work.read_refund({ refund: 're_1' });
  assert.deepEqual(factsOfCall(calls.at(-1)), {
    stripe_id: 're_1',
    refund: null,
    status: 'failed',
    why: 'declined',
  });
});

test('the part of the seller comes back from one transfer, once', async () => {
  const back = { id: 'b1', transfer: 'tr_1', cents: 500, stripe_id: null, refusals: 0 };
  const { calls, stripeCalls, work } = office({ back_to_take_v1: back });
  await work.take_back({ back: 'b1' });
  assert.deepEqual(stripeCalls, [
    ['back', 'tr_1', { amount: 500, metadata: { back: 'b1' } }, { idempotencyKey: 'back:b1:0' }],
  ]);
  assert.deepEqual(calls.at(-1), ['back_taken_v1', { p_id: 'b1', p_stripe_id: 'trr_1' }]);
  const done = office({ back_to_take_v1: { ...back, stripe_id: 'trr_1' } });
  await done.work.take_back({ back: 'b1' });
  assert.deepEqual(done.stripeCalls, []);
  const refused = office({ back_to_take_v1: back }, { back: no('balance_insufficient') });
  await assert.rejects(refused.work.take_back({ back: 'b1' }), /stripe_refused/);
  assert.deepEqual(refused.calls.at(-1), ['stripe_refused_v1', { p_what: 'back', p_id: 'b1' }]);
});

test('the facts of a dispute: what the bank holds now, and every fee', async () => {
  assert.deepEqual(disputeFactsOf(dispute()), {
    stripe_id: 'dp_1',
    intent: 'pi_1',
    status: 'needs_response',
    reason: 'product_not_received',
    taken_cents: 4280,
    fee_cents: 1500,
    answer_by: '2027-01-15T08:00:00.000Z',
  });
  const won = dispute({
    status: 'won',
    balance_transactions: [
      { amount: -4280, fee: 1500 },
      { amount: 4280, fee: 0 },
    ],
  });
  assert.equal(disputeFactsOf(won).taken_cents, 0, 'we have the money again');
  assert.equal(disputeFactsOf(won).fee_cents, 1500);
  const question = disputeFactsOf(dispute({ balance_transactions: [], evidence_details: {} }));
  assert.deepEqual([question.taken_cents, question.fee_cents, question.answer_by], [0, 0, null]);
  const { calls, work } = office();
  await work.read_dispute({ dispute: 'dp_1' });
  assert.equal(calls.at(-1)?.[0], 'update_dispute_v1');
});

test('the comparison: our books, and all the money that Stripe keeps for one place', async () => {
  const { calls, stripeCalls, work } = office({ expected_v1: 800, compared_v1: 'same' });
  await work.compare({ place: 'platform' });
  assert.deepEqual(stripeCalls, [['balance', {}, {}]]);
  assert.deepEqual(calls.at(-1), [
    'compared_v1',
    { p_place: 'platform', p_ours_cents: 800, p_stripe_cents: 800 },
  ]);
  await work.compare({ place: 'acct_1' });
  assert.deepEqual(stripeCalls.at(-1), ['balance', {}, { stripeAccount: 'acct_1' }]);
  const more = { available: [usd(1), { amount: 9, currency: 'eur' }], pending: [usd(-3)] };
  assert.equal(balanceOf({ ...more, connect_reserved: [usd(5)] } as unknown as Stripe.Balance), 3);
});

test('money that moves while we compare is no difference', async () => {
  let cents = 800;
  const { names, work } = office({ expected_v1: () => cents++ });
  await assert.rejects(work.compare({ place: 'platform' }), /^Error: money_moved$/);
  assert.ok(!names().includes('compared_v1'));
});
