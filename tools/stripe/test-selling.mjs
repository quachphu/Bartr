// Whole sales, from the offer to the handoff, with Stripe's real test system. No real money moves.
// npm run test:stripe
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { paymentFactsOf } from '../../supabase/functions/_shared/stripe.ts';
import { openOffice, stripe, noor } from './practice.mjs';

const { db, call, pay, check, handOver, work, sale, codeOf, confirm, atStripe, stateOf } =
  await openOffice();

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
