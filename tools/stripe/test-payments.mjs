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
const stripe = new Stripe(key);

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
