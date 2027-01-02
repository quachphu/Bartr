import assert from 'node:assert/strict';
import { test } from 'node:test';

import type Stripe from 'stripe';

import { paymentFactsOf, startHold, takePayment, type Payment } from '../_shared/stripe.ts';
import { handleHandoff } from '../handoff/handler.ts';
import { handlePayment } from '../payment/handler.ts';
import { handlePaymentCheck } from '../payment-check/handler.ts';

const exchange = 'e0000000-0000-4000-8000-000000000001';
const post = (body: unknown, method = 'POST') =>
  new Request('https://example.com', {
    method,
    ...(method === 'POST' && { body: JSON.stringify(body) }),
  });
const answerOf = async (response: Response) => [response.status, await response.json()];
const intent = (status: string, more: object = {}) =>
  ({
    id: 'pi_1',
    status,
    client_secret: 'pi_1_secret',
    amount_received: 0,
    latest_charge: null,
    ...more,
  }) as unknown as Stripe.PaymentIntent;
const waiting: Payment = {
  id: 'p1',
  state: 'waiting',
  intent: null,
  total_cents: 4280,
  exchange_id: exchange,
  email: 'noor@example.edu',
};
const noor = async () => 'noor';
const refusing = (word: string) => async () => Promise.reject(new Error(word));

test('the facts of a payment: no card, no name, no email', () => {
  const charge = {
    id: 'ch_1',
    payment_method_details: { card: { capture_before: 1_800_000_000, last4: '4242' } },
    billing_details: { name: 'Noor' },
    balance_transaction: { fee: 154, available_on: 1_800_144_000 },
  };
  assert.deepEqual(
    paymentFactsOf(intent('succeeded', { amount_received: 4280, latest_charge: charge })),
    {
      status: 'succeeded',
      captured_cents: 4280,
      capture_before: '2027-01-15T08:00:00.000Z',
      cost_cents: 154,
      charge: 'ch_1',
      card: null,
      available_on: '2027-01-17T00:00:00.000Z',
    },
  );
  assert.deepEqual(paymentFactsOf(intent('requires_payment_method')), {
    status: 'requires_payment_method',
    captured_cents: 0,
    capture_before: null,
    cost_cents: null,
    charge: null,
    card: null,
    available_on: null,
  });
});

test('the hold: our amount, only cards, taken later, and the same key for the same payment', async () => {
  const seen: unknown[] = [];
  const stripe = {
    paymentIntents: { create: async (...all: unknown[]) => void seen.push(...all) },
  };
  await startHold(stripe as unknown as Stripe, waiting);
  assert.deepEqual(seen, [
    {
      amount: 4280,
      currency: 'usd',
      capture_method: 'manual',
      allowed_payment_method_types: ['card'],
      transfer_group: exchange,
      receipt_email: 'noor@example.edu',
      metadata: { payment: 'p1' },
    },
    { idempotencyKey: 'payment:p1' },
  ]);
});

test('Stripe refuses to take the money twice: we look at what is true', async () => {
  const stripe = {
    paymentIntents: {
      capture: refusing('payment_intent_unexpected_state'),
      retrieve: async () => intent('succeeded'),
    },
  };
  assert.equal((await takePayment(stripe as unknown as Stripe, 'pi_1')).status, 'succeeded');
});

const pay = (body: unknown, more: object = {}, method = 'POST') =>
  handlePayment(post(body, method), {
    studentOf: noor,
    begin: async () => waiting,
    payer: async () => 'cus_1',
    start: async () => intent('requires_payment_method'),
    use: refusing('a sale never uses a card by itself'),
    saveIntent: async () => 'pi_1',
    read: async () => intent('requires_payment_method'),
    saveFacts: async () => 'held',
    ...more,
  });
const wish = { exchange_id: exchange, total_cents: 4280 };

test('the phone gets a secret for this payment only', async () => {
  const begun: unknown[] = [];
  const answer = await pay(wish, {
    begin: async (...all: unknown[]) => (begun.push(...all), waiting),
  });
  assert.deepEqual(await answerOf(answer), [
    200,
    { state: 'waiting', clientSecret: 'pi_1_secret' },
  ]);
  assert.deepEqual(begun, ['noor', exchange, 4280, false]);
});

test('a payment that began is continued, and never made a second time', async () => {
  const start = refusing('a second payment');
  const again = { begin: async () => ({ ...waiting, intent: 'pi_1' }), start };
  assert.deepEqual(await answerOf(await pay(wish, again)), [
    200,
    { state: 'waiting', clientSecret: 'pi_1_secret' },
  ]);
  const held = { ...again, read: async () => intent('requires_capture') };
  assert.deepEqual(await answerOf(await pay(wish, held)), [200, { state: 'held' }]);
  const done = { begin: async () => ({ ...waiting, intent: 'pi_1', state: 'held' }), start };
  assert.deepEqual(await answerOf(await pay(wish, done)), [200, { state: 'held' }]);
});

test('every refusal is a word, and nobody learns a technical text', async () => {
  assert.deepEqual(await answerOf(await pay(wish, {}, 'GET')), [405, { error: 'use_post' }]);
  assert.deepEqual(await answerOf(await pay(wish, { studentOf: async () => null })), [
    401,
    { error: 'signed_out' },
  ]);
  for (const body of [
    {},
    { ...wish, exchange_id: 'x' },
    { ...wish, total_cents: '4280' },
    null,
    5,
  ]) {
    assert.deepEqual(await answerOf(await pay(body)), [400, { error: 'not_found' }]);
  }
  assert.deepEqual(await answerOf(await pay(wish, { begin: refusing('price_changed') })), [
    400,
    { error: 'price_changed' },
  ]);
  assert.deepEqual(await answerOf(await pay(wish, { saveIntent: async () => 'exchange_ended' })), [
    400,
    { error: 'exchange_ended' },
  ]);
  assert.deepEqual(await answerOf(await pay(wish, { start: refusing('Invalid API Key: sk_') })), [
    503,
    { error: 'stripe_away' },
  ]);
});

const check = (more: object = {}) =>
  handlePaymentCheck(post({ exchange_id: exchange }), {
    studentOf: noor,
    intentOf: async () => 'pi_1',
    read: async () => intent('requires_capture'),
    saveFacts: async () => 'held',
    ...more,
  });

test('after the payment sheet closes, only Stripe says if it worked', async () => {
  assert.deepEqual(await answerOf(await check()), [200, { state: 'held' }]);
  assert.deepEqual(await answerOf(await check({ saveFacts: async () => 'waiting' })), [
    200,
    { state: 'waiting' },
  ]);
  assert.deepEqual(await answerOf(await check({ intentOf: async () => null })), [
    200,
    { state: 'waiting' },
  ]);
  assert.deepEqual(await answerOf(await check({ read: refusing('away') })), [
    503,
    { error: 'stripe_away' },
  ]);
});

const hand = (more: object = {}, body: unknown = { exchange_id: exchange, code: '123456' }) =>
  handleHandoff(post(body), {
    studentOf: noor,
    begin: async () => ({ result: 'paying', intent: 'pi_1' }),
    take: async () => intent('succeeded'),
    saveFacts: async () => 'charged',
    ...more,
  });

test('the handoff: first the money, then "done"', async () => {
  assert.deepEqual(await answerOf(await hand()), [200, { result: 'done' }]);
  const take = refusing('nobody takes money for a wrong code');
  for (const result of ['wrong', 'old', 'done']) {
    assert.deepEqual(await answerOf(await hand({ begin: async () => ({ result }), take })), [
      200,
      { result },
    ]);
  }
});

test('without a clear answer of Stripe, nobody hands over the item', async () => {
  assert.deepEqual(await answerOf(await hand({ take: refusing('away') })), [
    200,
    { result: 'paying' },
  ]);
  assert.deepEqual(await answerOf(await hand({ saveFacts: async () => 'taking' })), [
    200,
    { result: 'paying' },
  ]);
  assert.deepEqual(await answerOf(await hand({ saveFacts: refusing('amount_differs') })), [
    200,
    { result: 'paying' },
  ]);
  assert.deepEqual(await answerOf(await hand({ saveFacts: async () => 'ended' })), [
    200,
    { result: 'payment_ended' },
  ]);
  assert.deepEqual(await answerOf(await hand({ begin: refusing('check_first') })), [
    400,
    { error: 'check_first' },
  ]);
  assert.deepEqual(await answerOf(await hand({}, { exchange_id: exchange, code: 5 })), [
    400,
    { error: 'not_found' },
  ]);
});
