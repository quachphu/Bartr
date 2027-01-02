// A loan against Stripe's real test system: one confirmation for the hold and the price, a part of a hold, a new
// hold, a charge after the hold ended, and a card that says no. Everything is made up, and no real money moves.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';

import { maya, openOffice, stripe } from './practice.mjs';

const total = 700;
const value = 3000;
const declined = 'pm_card_visa_chargeDeclinedInsufficientFunds';

describe('a loan', { concurrency: 1 }, () => {
  let office;
  before(async () => {
    office = await openOffice();
  });
  after(() => office.db.close());
  // A new student has one loan at a time, so a failed test must not stop the next one.
  afterEach(() =>
    office.db.exec(
      `update app.exchanges set state = 'done', ended_at = now() where state = 'open'`,
    ),
  );

  const look = async (intent) =>
    stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge'] });
  /** At the pickup: the sheet for the hold, and after it the price by itself. */
  const place = async (exchange, { refuses = false } = {}) => {
    const first = await office.pay(exchange, total);
    assert.equal(first.kind, 'hold');
    await office.confirm(first.clientSecret);
    assert.equal(await office.check(exchange), 'held');
    if (refuses) await refuseFromNow(exchange);
    return office.pay(exchange, total);
  };
  /** Stripe has a card that can be saved and refuses every charge. It takes the place of the good card. */
  const refuseFromNow = async (exchange) => {
    const { rows } = await office.db.query('select customer from app.payers');
    const { id } = await stripe.paymentMethods.attach('pm_card_chargeCustomerFail', {
      customer: rows[0].customer,
    });
    await office.db.query('update app.loans set card = $2 where exchange_id = $1', [exchange, id]);
  };
  const pickUp = async (exchange) => {
    const code = await office.codeOf(exchange);
    assert.deepEqual(await office.handOver(exchange, code), { result: 'done' });
  };
  const giveBack = async (exchange) => {
    await office.photograph(exchange);
    const { code } = await office.call('show_code_v1', { p_exchange_id: exchange }, maya);
    assert.deepEqual(await office.handOver(exchange, code), { result: 'returned' });
  };
  const finish = (exchange, accept) =>
    office.call('finish_return_v1', { p_exchange_id: exchange, p_accept: accept }, maya);
  const report = (exchange, cents) =>
    office.call(
      'report_damage_v1',
      {
        p_key: crypto.randomUUID(),
        p_exchange_id: exchange,
        p_kind: 'stain',
        p_cents: cents,
        p_words: 'A stain.',
      },
      maya,
    );
  const decide = (exchange, cents) =>
    office.db.query(
      `select app.decide_loan((select number from app.exchanges where id = $1), $2, 'The photos show it.')`,
      [exchange, cents],
    );
  const work = async () => {
    await office.ask('plan_work_v1');
    // Maya has no real account at Stripe here. Sending money is tested in test-withdrawals.mjs.
    await office.db.exec(
      `update app.jobs set state = 'done' where kind in ('send_money', 'compare')`,
    );
    const { problems } = await office.work();
    return problems;
  };
  const cents = async (account, owner) =>
    Number(
      (await office.db.query('select app.balance_of($1, $2) as cents', [account, owner ?? null]))
        .rows[0].cents,
    );
  const borrowed = async () => {
    const exchange = await office.loan();
    assert.deepEqual(await place(exchange), { kind: 'price', state: 'held' });
    await pickUp(exchange);
    return exchange;
  };

  test('one confirmation at the pickup, then a good return: only the price was paid', async () => {
    const exchange = await borrowed();
    const [hold, price] = await office.paymentsOf(exchange);
    assert.deepEqual(
      [hold.kind, hold.state, hold.cents, price.kind, price.state, price.cents],
      ['hold', 'held', value, 'price', 'charged', total],
    );
    const atStripe = await look(hold.intent);
    assert.equal(atStripe.status, 'requires_capture');
    assert.equal(atStripe.amount_received, 0);
    const until = atStripe.latest_charge.payment_method_details.card.capture_before * 1000;
    assert.ok(
      until >= Date.parse((await office.loanOf(exchange)).return_by) + 90 * 3_600_000,
      'the hold is long enough for the return, the inspection and a decision',
    );
    assert.equal(await cents('student_payable', maya), -400);

    await giveBack(exchange);
    assert.equal((await finish(exchange, true)).loan.state, 'complete');
    await work();
    assert.equal((await look(hold.intent)).status, 'canceled');
    const { rows } = await office.db.query(
      `select count(*)::int as cards from app.loans where card is not null`,
    );
    assert.equal(rows[0].cards, 0, 'the saved card is forgotten');
  });

  test('the card refuses the hold: nothing is charged, and another card works', async () => {
    const exchange = await office.loan();
    const { clientSecret } = await office.pay(exchange, total);
    await assert.rejects(office.confirm(clientSecret, declined), { type: 'StripeCardError' });
    assert.equal(await office.check(exchange), 'waiting');
    await assert.rejects(office.codeOf(exchange), /payment_first/);
    assert.deepEqual(await place(exchange), { kind: 'price', state: 'held' });
    await office.call(
      'cancel_exchange_v1',
      { p_exchange_id: exchange, p_reason: 'not_needed', p_message: null },
      maya,
    );
    await work();
    for (const { intent } of await office.paymentsOf(exchange)) {
      const { status, amount_received } = await look(intent);
      assert.deepEqual([status, amount_received], ['canceled', 0]);
    }
  });

  test('the card allows the hold and refuses the price: another card pays the price', async () => {
    const exchange = await office.loan();
    const answer = await place(exchange, { refuses: true });
    assert.equal(answer.state, 'waiting');
    await assert.rejects(office.codeOf(exchange), /payment_first/);
    await office.confirm(answer.clientSecret);
    assert.equal(await office.check(exchange), 'held');
    await pickUp(exchange);
    await giveBack(exchange);
    await finish(exchange, true);
  });

  test('a damage that both agree on: exactly this part, and the bank gives the rest back', async () => {
    const exchange = await borrowed();
    await giveBack(exchange);
    await finish(exchange, false);
    const before = await cents('student_payable', maya);
    const { loan } = await report(exchange, 1200);
    await office.call(
      'answer_case_v1',
      { p_case_id: loan.case.id, p_words: 'I am sorry.', p_agrees: true },
      'a0000000-0000-4000-8000-000000000002',
    );
    assert.equal(await work(), 0);
    const [hold] = await office.paymentsOf(exchange);
    const { amount, amount_received, amount_capturable } = await look(hold.intent);
    assert.deepEqual([amount, amount_received, amount_capturable], [value, 1200, 0]);
    assert.equal((await cents('student_payable', maya)) - before, -1200);

    // The second person decides less. The difference goes back to the card.
    await office.call('ask_review_v1', { p_exchange_id: exchange, p_words: '' }, maya);
    await decide(exchange, 500);
    assert.equal(await work(), 0);
    assert.equal((await look(hold.intent)).latest_charge.amount_refunded, 700);
  });

  test('the hold is ending: a new one with the saved card, and the old one ends', async () => {
    const exchange = await borrowed();
    await giveBack(exchange);
    await report(exchange, 1200);
    await office.db.query(
      `update app.payments set capture_before = now() + interval '20 hours' where exchange_id = $1 and kind = 'hold'`,
      [exchange],
    );
    await work();
    const [old, , fresh] = await office.paymentsOf(exchange);
    assert.deepEqual([old.state, fresh.state, fresh.cents], ['released', 'held', value]);
    assert.equal((await look(old.intent)).status, 'canceled');
    assert.equal((await look(fresh.intent)).status, 'requires_capture');

    // Nobody decides in time: the new hold ends too, and nothing was ever taken.
    await office.db.query(
      `update app.payments set capture_before = now() + interval '5 hours' where exchange_id = $1 and kind = 'hold'`,
      [exchange],
    );
    await work();
    await work();
    const released = await look(fresh.intent);
    assert.deepEqual([released.status, released.amount_received], ['canceled', 0]);

    // Later a person decides, and after 48 hours the saved card pays exactly this amount.
    await office.pass(exchange, `interval '25 hours'`);
    await decide(exchange, 900);
    await work();
    assert.equal(
      (await office.loanOf(exchange)).charge.state,
      'waiting',
      'not before the 48 hours',
    );
    await office.pass(exchange, `interval '49 hours'`);
    assert.equal(await work(), 0);
    const { charge } = await office.loanOf(exchange);
    assert.deepEqual([charge.state, charge.cents], ['charged', 900]);
  });

  test('the saved card refuses a later charge two times: an open amount, paid with another card', async () => {
    const exchange = await borrowed();
    await refuseFromNow(exchange);
    await giveBack(exchange);
    await report(exchange, 1200);
    await office.db.query(
      `update app.payments set capture_before = now() + interval '5 hours' where exchange_id = $1 and kind = 'hold'`,
      [exchange],
    );
    await work();
    await office.pass(exchange, `interval '25 hours'`);
    await decide(exchange, 1200);
    const earned = await cents('student_payable', maya);
    await office.pass(exchange, `interval '49 hours'`);
    await work();
    assert.deepEqual(
      [
        (await office.loanOf(exchange)).charge.state,
        (await office.loanOf(exchange)).charge.refusals,
      ],
      ['waiting', 1],
    );
    await office.pass(exchange, `interval '73 hours'`);
    await work();
    assert.equal((await office.loanOf(exchange)).charge.state, 'open');
    assert.equal(await cents('student_payable', maya), earned, 'nobody pays for the borrower');

    const { clientSecret, kind } = await office.pay(exchange, 1200);
    assert.equal(kind, 'later');
    await office.confirm(clientSecret);
    assert.equal(await office.check(exchange), 'charged');
    assert.equal((await cents('student_payable', maya)) - earned, -1200);
    const intents = (await office.paymentsOf(exchange)).filter((one) => one.kind === 'later');
    assert.equal(intents.length, 1, 'three tries, and only one payment');
  });

  test('a bank that wants a question: the price opens the sheet again', async () => {
    const exchange = await office.loan();
    const first = await office.pay(exchange, total);
    // The test system cannot answer the question of a bank without a browser, so this hold stays open.
    const asked = await office.confirm(first.clientSecret, 'pm_card_authenticationRequired');
    assert.equal(asked.status, 'requires_action');
    assert.equal(await office.check(exchange), 'waiting');
    const again = await office.pay(exchange, total);
    assert.equal(again.clientSecret, first.clientSecret, 'the same payment goes on');
    await assert.rejects(office.codeOf(exchange), /payment_first/);
  });
});
