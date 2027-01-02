// Whole sales: our real server functions, our real database rules, and Stripe's real test system. Only the
// phone is missing, so `confirm` does what the payment sheet does. No real money moves.
// npm run test:stripe
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';

import {
  paymentFactsOf,
  readPayment,
  startHold,
  stripeFor,
  takePayment,
} from '../../supabase/functions/_shared/stripe.ts';
import { handleHandoff } from '../../supabase/functions/handoff/handler.ts';
import { handlePaymentCheck } from '../../supabase/functions/payment-check/handler.ts';
import { handlePayment } from '../../supabase/functions/payment/handler.ts';
import { handleWork } from '../../supabase/functions/worker/handler.ts';
import { tasks } from '../../supabase/functions/worker/tasks.ts';
import { openDatabase } from '../../supabase/tests/local-database.mjs';

const stripe = stripeFor(process.env.STRIPE_SECRET_KEY ?? '', 'local');
const maya = 'a0000000-0000-4000-8000-000000000001';
const noor = 'a0000000-0000-4000-8000-000000000002';
const campus = 'c0000000-0000-4000-8000-000000000001';

/** @type {Awaited<ReturnType<typeof openDatabase>>} */
let db;
before(async () => {
  db = await openDatabase();
  await db.exec(`
    insert into app.price_rules (kind, percent_hundredths, fixed_cents) values ('purchase', 1000, 100);
    insert into app.reserve_rule (floor_cents) values (1000);
    select app.post_entry('company_money', 'test', '[{"account": "stripe_balance", "cents": 1000}, {"account": "company_paid_in", "cents": -1000}]');
    update app.feature_flags set is_on = true where name = 'paid_deals';
    update app.limits set most = 1000000 where name like 'month_cents%';
    insert into app.campuses (id, name, short_name, is_open) values ('${campus}', 'Example State University', 'Example', true);
    insert into auth.users (id, email, email_confirmed_at) values
      ('${maya}', 'maya@example.edu', now()), ('${noor}', 'noor@example.edu', now());
    insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
      ('${maya}', '${campus}', 'Maya', 'Example', 'Maya', 'maya.wears', now()),
      ('${noor}', '${campus}', 'Noor', 'Example', 'Noor', 'noor.wears', now());
    insert into app.payout_accounts (student_id, stripe_account_id) values ('${maya}', 'acct_made_up');
    select api.update_payout_account_v1('acct_made_up', '{"transfers": "active", "payouts": "active", "waits_for_student": false,
      "waits_for_stripe": false, "is_closed": false, "deadline": null, "asks": []}', now());
  `);
});

/** Runs one function with the rights of our server, or of a student. */
async function call(name, values, student) {
  const names = Object.keys(values);
  const given = names.map((key, index) => `${key} => $${String(index + 1)}`).join(', ');
  return db.transaction(async (step) => {
    await step.query(
      `select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`,
      [student ?? '', JSON.stringify(student ? { sub: student } : {})],
    );
    await step.exec(`set local role ${student ? 'authenticated' : 'service_role'}`);
    const { rows } = await step.query(
      `select api.${name}(${given}) as answer`,
      names.map((key) => values[key]),
    );
    return rows[0]?.answer;
  });
}
const ask = (name, values = {}) => call(name, values);

const saveFacts = (intent, facts, seenAt) =>
  ask('update_payment_v1', { p_intent: intent, p_facts: facts, p_seen_at: seenAt });
const post = (body) =>
  new Request('https://example.com', { method: 'POST', body: JSON.stringify(body) });
const pay = async (exchange) => {
  const answer = await handlePayment(post({ exchange_id: exchange, total_cents: 4280 }), {
    studentOf: async () => noor,
    begin: (student, id, total) =>
      ask('begin_payment_v1', { p_student: student, p_exchange: id, p_total_cents: total }),
    start: (payment) => startHold(stripe, payment),
    saveIntent: (payment, intent) =>
      ask('save_payment_intent_v1', { p_payment: payment, p_intent: intent }),
    read: (intent) => readPayment(stripe, intent),
    saveFacts,
  });
  return answer.json();
};
const check = async (exchange) => {
  const answer = await handlePaymentCheck(post({ exchange_id: exchange }), {
    studentOf: async () => noor,
    intentOf: (student, id) => ask('payment_intent_v1', { p_student: student, p_exchange: id }),
    read: (intent) => readPayment(stripe, intent),
    saveFacts,
  });
  return (await answer.json()).state;
};
const handOver = async (exchange, code, take = (intent) => takePayment(stripe, intent)) => {
  const answer = await handleHandoff(post({ exchange_id: exchange, code }), {
    studentOf: async () => noor,
    begin: (student, id, given) =>
      ask('begin_handoff_v1', { p_student: student, p_exchange: id, p_code: given }),
    take,
    saveFacts,
  });
  return answer.json();
};
const work = async () => {
  const secret = 'a-made-up-worker-secret-of-32-letters';
  const answer = await handleWork(
    new Request('https://example.com', {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
    }),
    {
      secret,
      // The made-up seller has no account at Stripe, so nobody reads it here.
      plan: async () => undefined,
      claim: (most) => ask('claim_jobs_v1', { p_most: most }),
      finish: (id, attempt, problem) =>
        ask('finish_job_v1', { p_id: id, p_try: attempt, p_problem: problem }),
      work: tasks(stripe, ask),
    },
  );
  return answer.json();
};

/** Noor offered to buy a new item, and Maya said yes. */
async function sale() {
  const id = randomUUID();
  await db.query(
    `insert into app.items (id, owner_id, campus_id, request_key, title, type, size, color, condition, price_cents)
     values ($1, $2, $3, $1, 'Camel wool coat', 'Coat', 'S', 'Brown', 'Good', 3800)`,
    [id, maya, campus],
  );
  const wish = { p_key: id, p_item_id: id, p_total_cents: 4280, p_message: '' };
  const offer = await call('offer_to_buy_v1', wish, noor);
  const yes = { p_offer_id: offer.id, p_accept: true };
  return (await call('answer_offer_v1', yes, maya)).exchange_id;
}
const codeOf = async (exchange) => {
  await call('check_v1', { p_exchange_id: exchange }, noor);
  return (await call('show_code_v1', { p_exchange_id: exchange }, maya)).code;
};
/** What the payment sheet on the phone does. */
const confirm = (secret, card = 'pm_card_visa') =>
  stripe.paymentIntents.confirm(secret.split('_secret_')[0], {
    payment_method: card,
    return_url: 'https://example.com',
  });
const atStripe = (secret) => readPayment(stripe, secret.split('_secret_')[0]);
const stateOf = async (exchange) => {
  const { rows } = await db.query(
    `select deal.state || ' ' || payment.state as state from app.exchanges deal, app.payment_of(deal.id) payment where deal.id = $1`,
    [exchange],
  );
  return rows[0].state;
};

describe('a sale, with Stripe', { concurrency: true }, () => {
  test('from the offer to "done": held, then taken, and the ledger is the same as Stripe', async () => {
    const exchange = await sale();
    const { clientSecret } = await pay(exchange);
    assert.equal(await check(exchange), 'waiting');
    await confirm(clientSecret);
    assert.equal(await check(exchange), 'held');
    assert.equal((await atStripe(clientSecret)).amount_received, 0);

    assert.deepEqual(await handOver(exchange, await codeOf(exchange)), { result: 'done' });
    assert.equal(await stateOf(exchange), 'done charged');
    const facts = paymentFactsOf(await atStripe(clientSecret));
    assert.equal(facts.captured_cents, 4280);
    const { rows } = await db.query(
      `select sum(amount_cents)::int as cents from app.ledger_lines line join app.ledger_entries entry on entry.id = entry_id
       where account = 'stripe_balance' and ref = (select id::text from app.payments where exchange_id = $1)`,
      [exchange],
    );
    assert.equal(rows[0].cents, 4280 - facts.cost_cents);
  });

  test('two phones at the same moment make one payment', async () => {
    const exchange = await sale();
    const [one, two] = await Promise.all([pay(exchange), pay(exchange)]);
    assert.equal(one.clientSecret, two.clientSecret);
  });

  test('a refused card: nothing is held, and another card works for the same payment', async () => {
    const exchange = await sale();
    const { clientSecret } = await pay(exchange);
    await assert.rejects(confirm(clientSecret, 'pm_card_visa_chargeDeclined'), {
      code: 'card_declined',
    });
    assert.equal(await check(exchange), 'waiting');
    assert.equal((await pay(exchange)).clientSecret, clientSecret);
    await confirm(clientSecret, 'pm_card_mastercard');
    assert.equal(await check(exchange), 'held');
  });

  test('the bank wants a confirmation, and the buyer closes it: not paid', async () => {
    const exchange = await sale();
    const { clientSecret } = await pay(exchange);
    const { status } = await confirm(clientSecret, 'pm_card_authenticationRequired');
    assert.equal(status, 'requires_action');
    assert.equal(await check(exchange), 'waiting');
  });

  test('the buyer paid, and the phone was closed: opening the page again finds it', async () => {
    const exchange = await sale();
    await confirm((await pay(exchange)).clientSecret);
    assert.deepEqual(await pay(exchange), { state: 'held' });
  });

  test('the bank ends the hold before the handoff: no item changes hands, and the buyer can confirm again', async () => {
    const exchange = await sale();
    const first = await pay(exchange);
    await confirm(first.clientSecret);
    await check(exchange);
    const code = await codeOf(exchange);
    await stripe.paymentIntents.cancel(first.clientSecret.split('_secret_')[0]);
    assert.deepEqual(await handOver(exchange, code), { result: 'payment_ended' });
    assert.equal(await stateOf(exchange), 'open ended');
    const second = await pay(exchange);
    assert.notEqual(second.clientSecret, first.clientSecret);
    await confirm(second.clientSecret);
    assert.equal(await check(exchange), 'held');
  });
});

describe('the worker, with Stripe', () => {
  test('a cancelled exchange ends the hold, and a handoff without an answer is finished', async () => {
    const [cancelled, unsure] = await Promise.all([sale(), sale()]);
    const [one, two] = await Promise.all([pay(cancelled), pay(unsure)]);
    await Promise.all([confirm(one.clientSecret), confirm(two.clientSecret)]);
    assert.deepEqual(await Promise.all([check(cancelled), check(unsure)]), ['held', 'held']);

    const why = { p_exchange_id: cancelled, p_reason: 'not_needed', p_message: null };
    await call('cancel_exchange_v1', why, noor);
    const away = () => Promise.reject(new Error('the connection is gone'));
    assert.deepEqual(await handOver(unsure, await codeOf(unsure), away), { result: 'paying' });
    assert.equal(await stateOf(unsure), 'open taking');

    await db.exec(`update app.jobs set run_at = now() where state = 'waiting'`);
    const { problems } = await work();
    assert.equal(problems, 0);
    assert.equal(await stateOf(cancelled), 'cancelled released');
    assert.equal((await atStripe(one.clientSecret)).status, 'canceled');
    assert.equal(await stateOf(unsure), 'done charged');
    const { rows } = await db.query('select * from app.ledger_problems()');
    assert.deepEqual(rows, []);
  });
});
