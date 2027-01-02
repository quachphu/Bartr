// Money that goes back, with Stripe's real test system: refunds, disputes at a bank, and the daily comparison.
// The seller is a stand-in: see practice.mjs. npm run test:stripe
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { tasks } from '../../supabase/functions/worker/tasks.ts';
import { noor, paidSeller, stripe, until } from './practice.mjs';

async function office() {
  const seller = await paidSeller('000123456789');
  const { db, ask, call, money, atStripe, inBooks, jobsAgain } = seller;
  const one = async (sql, ...values) => Object.values((await db.query(sql, values)).rows[0])[0];
  const numberOf = (exchange) => one('select number from app.exchanges where id = $1', exchange);
  /** What a person of our team types. */
  const refund = async (exchange, item, fee) => {
    await db.exec(`update app.refunds set created_at = now() - interval '11 minutes'`);
    return one(
      'select app.refund($1, $2, $3, $4)',
      await numberOf(exchange),
      item,
      fee,
      'The lining was torn.',
    );
  };
  const intentOf = (exchange) =>
    one('select intent from app.payments where exchange_id = $1', exchange);
  const worker = tasks(stripe, ask);
  const linesOf = async (kind, student) =>
    (await (student ? call('my_money_v1', {}, student) : money())).lines.filter(
      (line) => line.kind === kind,
    );
  /** The seller's balance at Stripe, in our books, and what the daily comparison says. */
  const compared = async () => {
    await worker.compare({ place: seller.id });
    const open = await one('select count(*) from app.differences where ended_at is null');
    return [await atStripe(), await inBooks(), Number(open)];
  };
  const problems = () => one('select count(*) from app.ledger_problems()').then(Number);
  const allJobs = async () => {
    for (let round = 0; round < 3; round += 1) assert.equal((await jobsAgain()).problems, 0);
  };
  return { ...seller, one, refund, intentOf, worker, linesOf, compared, problems, allJobs };
}

/** Stripe's test bank opens a dispute some seconds after the payment. */
const disputeOf = async (intent) => {
  const { data } = await until(
    () => stripe.disputes.list({ payment_intent: intent }),
    (list) => list.data.length > 0 && list.data[0].balance_transactions.length > 0,
  );
  return data[0].id;
};
/** In the test system these words decide. */
const answerBank = async (id, words) => {
  await stripe.disputes.update(id, { evidence: { uncategorized_text: words }, submit: true });
  return until(
    () => stripe.disputes.retrieve(id),
    ({ status }) => ['won', 'lost'].includes(status),
  );
};

describe('money that goes back, with Stripe', { concurrency: true }, () => {
  test('the seller still has the money: a part goes back to the buyer, and the same part leaves the seller', async () => {
    const seller = await office();
    await seller.refund(seller.exchange, 1000, 0);
    assert.equal((await seller.money()).ready_cents, 2800, 'booked at once');
    await seller.allJobs();
    assert.deepEqual(await seller.compared(), [2800, 2800, 0]);
    const { data } = await stripe.refunds.list({
      payment_intent: await seller.intentOf(seller.exchange),
    });
    assert.deepEqual(
      data.map(({ amount, status }) => [amount, status]),
      [[1000, 'succeeded']],
    );
    assert.equal((await seller.linesOf('refund', noor))[0].state, 'done');

    // One cent that nobody wrote down.
    await stripe.transfers.createReversal(
      await seller.one('select stripe_id from app.transfers limit 1'),
      { amount: 1 },
    );
    assert.deepEqual(await seller.compared(), [2799, 2800, 1], 'the comparison finds one cent');
    assert.equal(await seller.problems(), 0);
  });

  test('the seller withdrew: the buyer gets everything, the seller never falls below zero, and new earnings pay it', async () => {
    const seller = await office();
    await seller.withdraw();
    await seller.allJobs();
    assert.deepEqual(await seller.compared(), [0, 0, 0]);
    await seller.refund(seller.exchange, 3800, 480);
    await seller.allJobs();
    assert.deepEqual(await seller.compared(), [0, 0, 0]);
    assert.deepEqual(
      [(await seller.money()).debt_cents, (await seller.money()).stop],
      [3800, 'debt_open'],
    );
    assert.equal((await seller.linesOf('refund', noor))[0].state, 'done');
    await seller.sell();
    await seller.receive();
    assert.deepEqual([(await seller.money()).debt_cents, await seller.atStripe()], [0, 0]);
    await seller.sell();
    await seller.receive();
    assert.deepEqual(await seller.compared(), [3800, 3800, 0], 'the next sale is for the seller');
    assert.equal(await seller.problems(), 0);
  });

  test('the bank of the buyer sends the refund back: it stays the money of the buyer', async () => {
    const seller = await office();
    const exchange = await seller.sell('pm_card_refundFail');
    const id = await seller.refund(exchange, 3800, 480);
    await seller.allJobs();
    const refund = await seller.one('select stripe_id from app.refunds where id = $1', id);
    const state = () => seller.one('select state from app.refunds where id = $1', id);
    await until(
      async () => (await seller.worker.read_refund({ refund }), state()),
      (now) => now === 'returned',
      // Stripe says "succeeded" first. The test bank answers after 2 minutes, and on a slow day after 11.
      900,
    );
    assert.equal(await state(), 'returned');
    assert.equal(Number(await seller.one(`select app.balance_of('refund_due', $1)`, noor)), -4280);
    assert.equal(
      await seller.one('select what from app.needs_person() limit 1'),
      'refund_returned',
    );
    assert.equal(await seller.problems(), 0);
  });

  test('a dispute that we win: the payment waits, and then the seller is paid', async () => {
    const seller = await office();
    const exchange = await seller.sell('pm_card_createDispute');
    const dispute = await disputeOf(await seller.intentOf(exchange));
    await seller.worker.read_dispute({ dispute });
    assert.equal(Number(await seller.one(`select app.balance_of('disputed')`)), 4280);
    await assert.rejects(seller.refund(exchange, 3800, 480), /dispute_open/);
    await seller.receive();
    assert.equal(await seller.atStripe(), 3800, 'only the first sale');
    assert.equal((await answerBank(dispute, 'winning_evidence')).status, 'won');
    await until(
      async () => (
        await seller.worker.read_dispute({ dispute }),
        Number(await seller.one(`select app.balance_of('disputed')`))
      ),
      (cents) => cents === 0,
    );
    await seller.receive();
    assert.deepEqual(await seller.compared(), [7600, 7600, 0]);
    assert.equal(await seller.problems(), 0);
  });

  test('a dispute that we lose after the seller was paid: the part comes back from the seller', async () => {
    const seller = await office();
    const exchange = await seller.sell('pm_card_createDispute');
    const dispute = await disputeOf(await seller.intentOf(exchange));
    // The message of Stripe came late: the seller has the money already.
    await seller.receive();
    assert.equal((await seller.money()).ready_cents, 7600);
    await seller.worker.read_dispute({ dispute });
    assert.equal((await seller.money()).ready_cents, 3800, 'this amount waits');
    assert.equal((await answerBank(dispute, 'losing_evidence')).status, 'lost');
    await seller.worker.read_dispute({ dispute });
    await seller.allJobs();
    assert.deepEqual(await seller.compared(), [3800, 3800, 0]);
    assert.equal((await seller.linesOf('back'))[0].why, 'dispute');
    assert.equal(await seller.problems(), 0);
  });
});
