// From a card payment to the seller's bank, and the way back, with Stripe's real test system. No real money moves.
// The seller is a stand-in: see practice.mjs. npm run test:stripe
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';

import { factsOf, keepOurRules, readSeller } from '../../supabase/functions/_shared/stripe.ts';
import {
  addBank,
  createSeller,
  createStandInSeller,
  maya,
  noor,
  openOffice,
  stripe,
  until,
} from './practice.mjs';

/** A seller with a finished sale of $38.00. The report time is over, and the worker sent the money. */
async function paidSeller(accountNumber) {
  const { id } = await createStandInSeller(accountNumber);
  const office = await openOffice(id);
  const { db, ask, call, sale, pay, confirm, check, handOver, codeOf, work } = office;
  const readNow = async () =>
    ask('update_payout_account_v1', {
      p_account: id,
      // A stand-in still has open questions. They are not what we test here.
      p_facts: { ...factsOf(await readSeller(stripe, id)), waits_for_student: false },
      p_seen_at: new Date(),
    });
  await readNow();
  const exchange = await sale();
  // With this card, the money is in our balance at once. Real cards need about 2 business days.
  await confirm((await pay(exchange)).clientSecret, 'pm_card_bypassPending');
  assert.equal(await check(exchange), 'held');
  assert.deepEqual(await handOver(exchange, await codeOf(exchange)), { result: 'done' });
  await db.query(`update app.exchanges set ended_at = now() - interval '25 hours'`);
  await ask('plan_work_v1');
  await db.exec(`update app.jobs set state = 'done' where kind = 'read_seller'`);
  assert.equal((await work()).problems, 0);
  // Stripe says in whole days when the money arrives.
  await db.exec(`update app.transfers set ready_at = now()`);
  await readNow();
  const money = () => call('my_money_v1', {}, maya);
  const withdraw = () =>
    call('request_withdrawal_v1', { p_key: randomUUID(), p_cents: 3800, p_cost_cents: 200 }, maya);
  const atStripe = async () => {
    const { available, pending } = await stripe.balance.retrieve({}, { stripeAccount: id });
    return available[0].amount + pending[0].amount;
  };
  /** Our books say how much this seller has at Stripe. */
  const inBooks = async () =>
    Number((await db.query(`select app.balance_of('seller_balances') as cents`)).rows[0].cents);
  const jobsAgain = () =>
    db.exec(`update app.jobs set run_at = now() where state = 'waiting'`).then(() => work());
  const readWithdrawal = async () => {
    await db.exec(`update app.withdrawals set seen_at = now() - interval '2 days'`);
    await ask('plan_work_v1');
    await db.exec(`update app.jobs set state = 'done' where kind = 'read_seller'`);
    await jobsAgain();
    return (await money()).lines.find(({ kind }) => kind === 'withdrawal');
  };
  return { ...office, id, money, withdraw, atStripe, inBooks, jobsAgain, readWithdrawal };
}

describe('the money of the seller, with Stripe', { concurrency: true }, () => {
  test('a sale of $38.00: the seller has $38.00, and $36.00 reach the bank', async () => {
    const seller = await paidSeller('000123456789');
    assert.equal((await seller.money()).ready_cents, 3800);
    assert.equal(await seller.atStripe(), 3800);
    assert.equal(await seller.inBooks(), 3800);
    const { payments } = await stripe.balanceSettings.retrieve({}, { stripeAccount: seller.id });
    assert.equal(payments.payouts.schedule.interval, 'manual');
    assert.equal(payments.debit_negative_balances, false);

    await seller.withdraw();
    await assert.rejects(seller.withdraw(), /withdrawal_open/);
    const sent = await until(
      async () => (await seller.jobsAgain(), (await seller.money()).lines[0]),
      (line) => line.sent_at !== null,
    );
    assert.equal(sent.bank_cents, 3600);
    await seller.jobsAgain();
    assert.equal(await seller.atStripe(), 0, 'the bank part and the cost left');
    assert.equal(await seller.inBooks(), 0, 'and our books say the same');
    const { data } = await stripe.payouts.list({}, { stripeAccount: seller.id });
    assert.deepEqual(
      data.map(({ amount }) => amount),
      [3600],
      'one payout',
    );
    const paid = await until(seller.readWithdrawal, ({ state }) => state === 'paid');
    assert.equal(paid.state, 'paid');
  });

  test('the bank sends it back: the amount and the cost are the seller’s again, at Stripe too', async () => {
    const seller = await paidSeller('000111111113');
    await seller.withdraw();
    await until(
      async () => (await seller.jobsAgain(), (await seller.money()).lines[0]),
      (line) => line.sent_at !== null,
    );
    await seller.jobsAgain();
    const back = await until(seller.readWithdrawal, ({ state }) => state === 'returned');
    assert.deepEqual([back.state, back.why], ['returned', 'account_closed']);
    await seller.jobsAgain();
    assert.equal((await seller.money()).ready_cents, 3800);
    assert.equal(await seller.inBooks(), 3800);
    assert.equal(await seller.atStripe(), 3800);
    await assert.rejects(seller.withdraw(), /bank_refused/);
    assert.equal((await seller.call('my_money_v1', {}, noor)).ready_cents, 0);
  });

  test('our server may set our rules for a real Express account, and no money means a clear "no"', async () => {
    const { id } = await createSeller('express');
    await addBank(id);
    const { payments } = await keepOurRules(stripe, id);
    assert.equal(payments.payouts.schedule.interval, 'manual');
    // Not "not allowed": for a seller with money, our server may do it. The last proof is the phone test.
    await assert.rejects(
      stripe.payouts.create({ amount: 1000, currency: 'usd' }, { stripeAccount: id }),
      { code: 'balance_insufficient' },
    );
  });
});
