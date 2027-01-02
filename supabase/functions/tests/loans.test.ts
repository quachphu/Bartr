import assert from 'node:assert/strict';
import { test } from 'node:test';

import Stripe from 'stripe';

import { paymentFactsOf, startHold, takePayment, type Payment } from '../_shared/stripe.ts';
import { handlePayment } from '../payment/handler.ts';
import { tasks } from '../worker/tasks.ts';

const exchange = 'e0000000-0000-4000-8000-000000000001';
const hold: Payment = {
  id: 'h1',
  kind: 'hold',
  state: 'waiting',
  intent: null,
  total_cents: 3000,
  exchange_id: exchange,
  email: 'noor@example.edu',
  customer: null,
  card: null,
};
const price: Payment = {
  ...hold,
  id: 'p1',
  kind: 'price',
  total_cents: 700,
  customer: 'cus_1',
  card: 'pm_1',
};
const later = { ...price, id: 'l1', kind: 'later', total_cents: 1200, refusals: 0 } as Payment;

const intent = (id: string, status: string, more: object = {}) =>
  ({
    id,
    status,
    client_secret: `${id}_secret`,
    amount_received: 0,
    latest_charge: null,
    payment_method: 'pm_1',
    ...more,
  }) as unknown as Stripe.PaymentIntent;
const no = (code = 'card_declined') => {
  throw new Stripe.errors.StripeCardError({
    type: 'card_error',
    message: 'A long text',
    code,
    statusCode: 402,
  } as never);
};
const invalid = (code: string, param?: string) => {
  throw new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    message: 'A long text',
    code,
    param,
    statusCode: 400,
  } as never);
};

/** One tap on "Pay and place the hold". `begin` answers with these payments, one for each call. */
async function pay(
  payment: Payment,
  {
    use = async () => intent('pi_1', 'requires_capture'),
    read = async () => intent('pi_1', 'requires_payment_method'),
    start = async () => intent('pi_1', 'requires_payment_method'),
    body = {},
  }: {
    use?: () => Promise<Stripe.PaymentIntent>;
    read?: () => Promise<Stripe.PaymentIntent>;
    start?: (payment: Payment) => Promise<Stripe.PaymentIntent>;
    body?: object;
  } = {},
) {
  const calls: unknown[][] = [];
  const response = await handlePayment(
    new Request('https://example.com', {
      method: 'POST',
      body: JSON.stringify({ exchange_id: exchange, total_cents: 700, agreed: true, ...body }),
    }),
    {
      studentOf: async () => 'noor',
      begin: async (...all) => {
        calls.push(['begin', ...all]);
        return payment;
      },
      payer: async (student, email) => {
        calls.push(['payer', student, email]);
        return 'cus_1';
      },
      start: async (one) => {
        calls.push(['start', one.customer]);
        return start(one);
      },
      saveIntent: async (_id, made) => made,
      use: async (one, made) => {
        calls.push(['use', one.card, made]);
        return use();
      },
      read: async () => {
        calls.push(['read']);
        return read();
      },
      saveFacts: async (_intent, facts) => {
        calls.push(['save', facts.status]);
        return facts.status === 'requires_capture' ? 'held' : facts.status;
      },
    },
  );
  return { answer: await response.json(), calls };
}

test('the hold: with a customer and the promise that the card can be used later', async () => {
  const seen: unknown[] = [];
  const stripe = {
    paymentIntents: { create: async (...all: unknown[]) => void seen.push(all) },
  } as unknown as Stripe;
  await startHold(stripe, { ...hold, customer: 'cus_1' });
  await startHold(stripe, price);
  await startHold(stripe, later);
  assert.deepEqual(seen[0], [
    {
      amount: 3000,
      currency: 'usd',
      capture_method: 'manual',
      allowed_payment_method_types: ['card'],
      transfer_group: exchange,
      receipt_email: 'noor@example.edu',
      metadata: { payment: 'h1' },
      customer: 'cus_1',
      setup_future_usage: 'off_session',
    },
    { idempotencyKey: 'payment:h1' },
  ]);
  const [second, third] = [seen[1], seen[2]] as { setup_future_usage?: string }[][];
  assert.equal(second?.[0]?.setup_future_usage, undefined);
  assert.equal((third?.[0] as { capture_method: string }).capture_method, 'automatic');
});

test('the facts hold the number of the card, never its name or digits', () => {
  const facts = paymentFactsOf(intent('pi_1', 'requires_capture'));
  assert.equal(facts.card, 'pm_1');
  const full = paymentFactsOf(
    intent('pi_1', 'succeeded', { payment_method: { id: 'pm_2', card: { last4: '4242' } } }),
  );
  assert.equal(full.card, 'pm_2');
  assert.ok(!JSON.stringify(full).includes('4242'));
});

test('first the sheet for the hold: the borrower gets a number at Stripe once', async () => {
  const { answer, calls } = await pay(hold);
  assert.deepEqual(answer, { kind: 'hold', state: 'waiting', clientSecret: 'pi_1_secret' });
  assert.deepEqual(calls, [
    ['begin', 'noor', exchange, 700, true],
    ['payer', 'noor', 'noor@example.edu'],
    ['start', 'cus_1'],
  ]);
});

test('"agreed" must be a real yes', async () => {
  const { calls } = await pay(hold, { body: { agreed: 'yes' } });
  assert.deepEqual(calls[0], ['begin', 'noor', exchange, 700, false]);
});

test('then the price, with the same card and without a second sheet', async () => {
  const { answer, calls } = await pay(price);
  assert.deepEqual(answer, { kind: 'price', state: 'held' });
  assert.deepEqual(calls.slice(1), [
    ['start', 'cus_1'],
    ['use', 'pm_1', 'pi_1'],
    ['save', 'requires_capture'],
  ]);
});

test('the card refuses the price: the sheet opens, so the borrower can choose another card', async () => {
  const { answer } = await pay(price, { use: async () => no() });
  assert.deepEqual(answer, { kind: 'price', state: 'waiting', clientSecret: 'pi_1_secret' });
});

test('the bank wants one more confirmation for the price: the sheet opens', async () => {
  const { answer } = await pay(price, { use: async () => intent('pi_1', 'requires_action') });
  assert.deepEqual(answer, { kind: 'price', state: 'waiting', clientSecret: 'pi_1_secret' });
});

test('an open amount is paid in the sheet, with the payment that we already have', async () => {
  const { answer, calls } = await pay({ ...later, state: 'open', intent: 'pi_1' });
  assert.deepEqual(answer, { kind: 'later', state: 'waiting', clientSecret: 'pi_1_secret' });
  assert.deepEqual(calls.slice(1), [['read']]);
});

/** Our database and Stripe, as two lists of what was asked. */
function office(doors: Record<string, unknown>, stripeDoes: Record<string, () => unknown> = {}) {
  const calls: unknown[][] = [];
  const stripeCalls: unknown[][] = [];
  const at =
    (name: string, answer?: unknown) =>
    async (...all: unknown[]) => {
      stripeCalls.push([name, ...all]);
      return stripeDoes[name] ? stripeDoes[name]() : answer;
    };
  const stripe = {
    paymentIntents: {
      create: at('create', intent('pi_9', 'requires_payment_method')),
      confirm: at('confirm', intent('pi_9', 'succeeded', { amount_received: 1200 })),
      capture: at('capture', intent('pi_9', 'succeeded', { amount_received: 1200 })),
      retrieve: at('read', intent('pi_9', 'requires_payment_method')),
    },
    paymentMethods: { detach: at('detach') },
    customers: { del: at('delete') },
  } as unknown as Stripe;
  const ask = async <Answer>(name: string, values: Record<string, unknown>) => {
    calls.push([name, values]);
    return doors[name] as Answer;
  };
  return { calls, stripeCalls, names: () => calls.map(([name]) => name), work: tasks(stripe, ask) };
}

test('a part of the hold: exactly the decided cents, once', async () => {
  const { work, stripeCalls } = office({ update_payment_v1: 'charged' });
  await work.take_part({ intent: 'pi_9', cents: 1200 });
  assert.deepEqual(stripeCalls, [
    [
      'capture',
      'pi_9',
      { amount_to_capture: 1200, expand: ['latest_charge.balance_transaction'] },
      { idempotencyKey: 'take:pi_9' },
    ],
  ]);
});

test('a part without an amount never becomes the full hold', async () => {
  const { work, stripeCalls } = office({ update_payment_v1: 'charged' });
  for (const cents of [undefined, 0, -5, 12.5]) {
    await assert.rejects(work.take_part({ intent: 'pi_9', ...(cents !== undefined && { cents }) }));
  }
  assert.deepEqual(stripeCalls, []);
});

test('a sale still takes the full amount', async () => {
  const { stripeCalls } = office({});
  const stripe = {
    paymentIntents: { capture: async (...all: unknown[]) => stripeCalls.push(all) },
  } as unknown as Stripe;
  await takePayment(stripe, 'pi_9');
  assert.deepEqual(stripeCalls[0]?.[1], { expand: ['latest_charge.balance_transaction'] });
});

test('a decided amount later: our server uses the saved card, without the student', async () => {
  const { work, calls, stripeCalls } = office({
    card_to_try_v1: later,
    save_payment_intent_v1: 'pi_9',
    update_payment_v1: 'charged',
  });
  await work.charge_later({ payment: 'l1' });
  assert.equal(stripeCalls[0]?.[0], 'create');
  assert.deepEqual(stripeCalls[1], [
    'confirm',
    'pi_9',
    {
      payment_method: 'pm_1',
      off_session: true,
      setup_future_usage: '',
      expand: ['latest_charge.balance_transaction'],
    },
    { idempotencyKey: 'use:l1:0' },
  ]);
  assert.deepEqual(
    calls.map(([name]) => name),
    ['card_to_try_v1', 'save_payment_intent_v1', 'update_payment_v1'],
  );
});

test('the second try uses the same payment, so nobody can pay two times', async () => {
  const { work, stripeCalls } = office({
    card_to_try_v1: { ...later, intent: 'pi_9', refusals: 1 },
    update_payment_v1: 'charged',
  });
  await work.charge_later({ payment: 'l1' });
  assert.deepEqual(stripeCalls[0]?.[3], { idempotencyKey: 'use:l1:1' });
});

test('not due, or a student asked for a review: nothing happens at Stripe', async () => {
  const { work, stripeCalls } = office({ card_to_try_v1: null });
  await work.charge_later({ payment: 'l1' });
  await work.try_hold({ payment: 'h1' });
  assert.deepEqual(stripeCalls, []);
});

test('the saved card refuses: the database counts it, and the job is done', async () => {
  const { work, calls } = office(
    { card_to_try_v1: { ...later, intent: 'pi_9' } },
    { confirm: () => no() },
  );
  await work.charge_later({ payment: 'l1' });
  assert.deepEqual(calls[1], ['card_refused_v1', { p_payment: 'l1', p_refusals: 0 }]);
});

test('the bank asks a question, and nobody is there to answer: a refusal too', async () => {
  const { work, names } = office(
    { card_to_try_v1: { ...later, intent: 'pi_9' } },
    { confirm: () => intent('pi_9', 'requires_action') },
  );
  await work.charge_later({ payment: 'l1' });
  assert.deepEqual(names(), ['card_to_try_v1', 'card_refused_v1']);
});

test('no saved card: the same as a refusal, and Stripe is not asked', async () => {
  const { work, names, stripeCalls } = office({
    card_to_try_v1: { ...later, intent: 'pi_9', card: null },
  });
  await work.charge_later({ payment: 'l1' });
  assert.deepEqual(names(), ['card_to_try_v1', 'card_refused_v1']);
  assert.deepEqual(stripeCalls, []);
});

test('the student paid in the app at the same moment: we look at what is true', async () => {
  const { work, calls } = office(
    { card_to_try_v1: { ...later, intent: 'pi_9' }, update_payment_v1: 'charged' },
    {
      confirm: () => invalid('payment_intent_unexpected_state'),
      read: () => intent('pi_9', 'succeeded', { amount_received: 1200 }),
    },
  );
  await work.charge_later({ payment: 'l1' });
  assert.equal(calls[1]?.[0], 'update_payment_v1');
});

test('the saved card is gone at Stripe: a refusal. A mistake of ours: never a refusal', async () => {
  const gone = office(
    { card_to_try_v1: { ...later, intent: 'pi_9' } },
    { confirm: () => invalid('resource_missing', 'payment_method') },
  );
  await gone.work.charge_later({ payment: 'l1' });
  assert.deepEqual(gone.names(), ['card_to_try_v1', 'card_refused_v1']);
  const ours = office(
    { card_to_try_v1: { ...later, intent: 'pi_9' } },
    { confirm: () => invalid('parameter_invalid', 'off_session') },
  );
  await assert.rejects(ours.work.charge_later({ payment: 'l1' }));
  assert.deepEqual(ours.names(), ['card_to_try_v1']);
});

test('Stripe is silent: the job runs again with the same key, and nobody is called a refuser', async () => {
  const { work, names } = office(
    { card_to_try_v1: { ...later, intent: 'pi_9' } },
    {
      confirm: () => {
        throw new Stripe.errors.StripeConnectionError({ message: 'no answer' } as never);
      },
    },
  );
  await assert.rejects(work.charge_later({ payment: 'l1' }));
  assert.deepEqual(names(), ['card_to_try_v1']);
});

test('the loan ended while we made the new hold: the card is not used', async () => {
  const { work, stripeCalls } = office({
    card_to_try_v1: { ...hold, card: 'pm_1' },
    save_payment_intent_v1: 'exchange_ended',
  });
  await work.try_hold({ payment: 'h1' });
  assert.deepEqual(
    stripeCalls.map(([name]) => name),
    ['create'],
  );
});

test('a card and a customer are forgotten, also when Stripe already did it', async () => {
  const { work, stripeCalls } = office({}, { detach: () => invalid('resource_missing') });
  await work.forget_card({ card: 'pm_1' });
  await work.forget_payer({ customer: 'cus_1' });
  assert.deepEqual(stripeCalls, [
    ['detach', 'pm_1'],
    ['delete', 'cus_1'],
  ]);
});
