// Runs our payment steps against the real Stripe test system. No real money moves.
// npm run test:stripe
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import Stripe from 'stripe';

const key = process.env.STRIPE_SECRET_KEY ?? '';
if (!/^[sr]k_test_/.test(key)) {
  throw new Error('This needs a Stripe TEST key in supabase/functions/.env. Never use a live key.');
}
const stripe = new Stripe(key, { apiVersion: '2026-12-16.endive' });

const hold = (options = {}, idempotencyKey = randomUUID()) =>
  stripe.paymentIntents.create(
    {
      amount: 3299,
      currency: 'usd',
      capture_method: 'manual',
      confirm: true,
      payment_method: 'pm_card_visa',
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      expand: ['latest_charge'],
      metadata: { made_by: 'tools/stripe/test-payments.mjs' },
      ...options,
    },
    { idempotencyKey },
  );

test('accept an offer: the card is held, not charged, for longer than our 5 days', async () => {
  const payment = await hold();

  assert.equal(payment.status, 'requires_capture');
  assert.equal(payment.amount_received, 0);
  const captureBefore = payment.latest_charge.payment_method_details.card.capture_before;
  const days = (captureBefore * 1000 - Date.now()) / 86_400_000;
  assert.ok(days > 5, `the hold lasts only ${days.toFixed(1)} days`);
  await stripe.paymentIntents.cancel(payment.id);
});

test('the same request sent twice makes one hold', async () => {
  const idempotencyKey = randomUUID();

  const [first, second] = [await hold({}, idempotencyKey), await hold({}, idempotencyKey)];

  assert.equal(first.id, second.id);
  await stripe.paymentIntents.cancel(first.id);
});

test('both people confirm: the money is taken, and can be returned in full', async () => {
  const held = await hold();

  const paid = await stripe.paymentIntents.capture(held.id, {}, { idempotencyKey: randomUUID() });
  assert.equal(paid.status, 'succeeded');
  assert.equal(paid.amount_received, 3299);

  const refund = await stripe.refunds.create({ payment_intent: held.id });
  assert.equal(refund.amount, 3299);
  assert.equal(refund.status, 'succeeded');
});

test('the meeting never happens: the hold ends and nothing was charged', async () => {
  const held = await hold();

  const cancelled = await stripe.paymentIntents.cancel(held.id);

  assert.equal(cancelled.status, 'canceled');
  assert.equal(cancelled.amount_received, 0);
});

test('a card with no money is refused with a clear reason', async () => {
  await assert.rejects(hold({ payment_method: 'pm_card_visa_chargeDeclinedInsufficientFunds' }), {
    code: 'card_declined',
    decline_code: 'insufficient_funds',
  });
});

test('a loan: a refused second hold leaves the first one, and only a decided part is taken, once', async () => {
  const borrower = await stripe.customers.create({ name: 'Test Borrower' });
  const card = (id) => stripe.paymentMethods.attach(id, { customer: borrower.id });
  const [good, refused] = await Promise.all([
    card('pm_card_visa'),
    card('pm_card_chargeCustomerFail'),
  ]);
  const loan = { amount: 10000, customer: borrower.id };
  const first = await hold({
    ...loan,
    payment_method: good.id,
    setup_future_usage: 'off_session',
  });

  await assert.rejects(hold({ ...loan, payment_method: refused.id, off_session: true }), {
    code: 'card_declined',
  });
  assert.equal((await stripe.paymentIntents.retrieve(first.id)).status, 'requires_capture');

  const decided = await stripe.paymentIntents.capture(first.id, { amount_to_capture: 2500 });
  assert.equal(decided.amount_received, 2500);
  await assert.rejects(stripe.paymentIntents.capture(first.id, { amount_to_capture: 100 }), {
    code: 'payment_intent_unexpected_state',
  });
});

test('nobody can take more than the agreed value of the hold', async () => {
  const held = await hold({ amount: 10000 });

  await assert.rejects(stripe.paymentIntents.capture(held.id, { amount_to_capture: 10001 }), {
    code: 'amount_too_large',
  });
  await stripe.paymentIntents.cancel(held.id);
});
