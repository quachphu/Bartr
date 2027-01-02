// From a card payment to the seller's bank, and the way back, with Stripe's real test system. No real money moves.
// The seller is a stand-in: see practice.mjs. npm run test:stripe
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { keepOurRules } from '../../supabase/functions/_shared/stripe.ts';
import { addBank, createSeller, noor, paidSeller, stripe, until } from './practice.mjs';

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
