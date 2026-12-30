import assert from 'node:assert/strict';
import { test } from 'node:test';

import Stripe from 'stripe';

import { handleStripeWebhook, type StripeEventRecord } from '../stripe-webhook/handler.ts';

const webhookSecret = 'whsec_example';
const stripe = new Stripe('sk_test_example');

const event = {
  id: 'evt_1',
  object: 'event',
  type: 'payment_intent.succeeded',
  created: 1_800_000_000,
  livemode: false,
  data: { object: { id: 'pi_1', object: 'payment_intent', receipt_email: 'student@example.edu' } },
};

async function send(options: { body?: string; secret?: string; signature?: string | null } = {}) {
  const body = options.body ?? JSON.stringify(event);
  const signature =
    options.signature === undefined
      ? await stripe.webhooks.generateTestHeaderStringAsync({
          payload: body,
          secret: options.secret ?? webhookSecret,
        })
      : options.signature;
  return new Request('https://example.com/stripe-webhook', {
    method: 'POST',
    body,
    headers: signature === null ? {} : { 'stripe-signature': signature },
  });
}

function setup(save: (record: StripeEventRecord) => Promise<void> = async () => {}) {
  const saved: StripeEventRecord[] = [];
  const handle = (request: Request) =>
    handleStripeWebhook(request, {
      stripe,
      webhookSecret,
      save: async (record) => {
        await save(record);
        saved.push(record);
      },
    });
  return { saved, handle };
}

test('a real event is saved, with ids only and no personal data', async () => {
  const { saved, handle } = setup();

  const response = await handle(await send());

  assert.equal(response.status, 200);
  assert.deepEqual(saved, [
    {
      id: 'evt_1',
      type: 'payment_intent.succeeded',
      objectId: 'pi_1',
      createdAt: '2027-01-15T08:00:00.000Z',
      livemode: false,
    },
  ]);
});

test('an event signed with another secret is refused', async () => {
  const { saved, handle } = setup();

  const response = await handle(await send({ secret: 'whsec_someone_else' }));

  assert.equal(response.status, 400);
  assert.equal(saved.length, 0);
});

test('an event changed on the way is refused', async () => {
  const { saved, handle } = setup();
  const signature = (await send()).headers.get('stripe-signature');
  const body = JSON.stringify({ ...event, type: 'charge.refunded' });

  const response = await handle(await send({ body, signature }));

  assert.equal(response.status, 400);
  assert.equal(saved.length, 0);
});

test('a message with no signature is refused', async () => {
  const { saved, handle } = setup();

  assert.equal((await handle(await send({ signature: null }))).status, 400);
  assert.equal(saved.length, 0);
});

test('if the database is down, Stripe is told to send the event again', async () => {
  const { handle } = setup(async () => {
    throw new Error('connection refused at 10.0.0.1');
  });

  const response = await handle(await send());

  assert.equal(response.status, 500);
  assert.ok(!(await response.text()).includes('10.0.0.1'));
});

test('only POST is accepted', async () => {
  const { handle } = setup();

  assert.equal((await handle(new Request('https://example.com/stripe-webhook'))).status, 405);
});
