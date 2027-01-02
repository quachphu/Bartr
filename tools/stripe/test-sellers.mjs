// Shows what a seller must set up and who carries a loss, against the real Stripe test system. No real money moves.
// npm run test:stripe
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

import {
  factsOf,
  readSeller,
  sellerDetails,
  stripeFor,
} from '../../supabase/functions/_shared/stripe.ts';

const key = process.env.STRIPE_SECRET_KEY ?? '';
if (!/^[sr]k_test_/.test(key)) {
  throw new Error('This needs a Stripe TEST key in supabase/functions/.env. Never use a live key.');
}
const stripe = stripeFor(key, 'local');
const once = () => ({ idempotencyKey: randomUUID() });
const include = ['configuration.recipient', 'requirements'];

// The real app uses "express". Only a person can finish that type, in Stripe's own form. Tests that need a finished
// seller use a STAND-IN with "none", which a script may fill in. They are a good sign for Express, not a proof.
// The proof is docs/engineering/express-device-test.md.
// The setup is the one that our server function sends.
const person = { email: 'seller@example.com', first_name: 'Test', last_name: 'Student' };
const createSeller = (dashboard, options) =>
  stripe.v2.core.accounts.create({ ...sellerDetails(person), dashboard, include }, options);

const transfersStatus = (seller) =>
  seller.configuration.recipient.capabilities.stripe_balance.stripe_transfers.status;
const needs = (seller, deadline) =>
  (seller.requirements?.entries ?? [])
    .filter((entry) => entry.minimum_deadline.status === deadline)
    .map((entry) => entry.description);
const asksForBirthdayOrSsn = (list) =>
  list.filter((name) => /date_of_birth|ssn|id_number/.test(name));

async function until(read, isDone, seconds = 40) {
  const end = Date.now() + seconds * 1000;
  let value = await read();
  while (!isDone(value) && Date.now() < end) {
    await wait(2000);
    value = await read();
  }
  return value;
}

async function createStandInSeller(bank) {
  const { id } = await createSeller('none');
  const accepted = {
    date: new Date(Date.now() - 60_000).toISOString(),
    ip: '8.8.8.8',
    user_agent: 'test',
  };
  await stripe.v2.core.accounts.update(id, {
    identity: { attestations: { terms_of_service: { account: accepted } } },
  });
  await stripe.accounts.createExternalAccount(id, { external_account: bank });
  return until(
    () => stripe.v2.core.accounts.retrieve(id, { include }),
    (seller) => transfersStatus(seller) === 'active',
  );
}

const buy = (paymentMethod = 'pm_card_bypassPending') =>
  stripe.paymentIntents.create(
    {
      amount: 2500,
      currency: 'usd',
      confirm: true,
      payment_method: paymentMethod,
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      transfer_group: `test-${randomUUID()}`,
      metadata: { made_by: 'tools/stripe/test-sellers.mjs' },
    },
    once(),
  );
const paySeller = (payment, destination) =>
  stripe.transfers.create(
    {
      amount: 2000,
      currency: 'usd',
      destination,
      transfer_group: payment.transfer_group,
      source_transaction: payment.latest_charge,
    },
    once(),
  );
const available = async (sellerId) =>
  (await stripe.balance.retrieve({}, { stripeAccount: sellerId })).available[0].amount;
const bankAccount = (accountNumber) => ({
  object: 'bank_account',
  country: 'US',
  currency: 'usd',
  routing_number: '110000000',
  account_number: accountNumber,
});

describe('Express seller who has not finished the form', { concurrency: true }, () => {
  test('two taps on "Begin" make one account, and our server reads "not finished"', async () => {
    const same = { idempotencyKey: `payout-account:${randomUUID()}` };

    const first = await createSeller('express', same);
    const second = await createSeller('express', same);

    assert.equal(first.id, second.id);
    const facts = factsOf(await readSeller(stripe, first.id));
    assert.equal(facts.waits_for_student, true);
    assert.equal(facts.is_closed, false);
    assert.notEqual(facts.transfers, 'active');
    assert.notEqual(facts.payouts, 'active');
  });

  test('a buyer can pay, the money waits, and Stripe refuses to pay this seller', async () => {
    const [payment, seller] = await Promise.all([buy(), createSeller('express')]);

    assert.equal(payment.status, 'succeeded');
    assert.notEqual(transfersStatus(seller), 'active');
    await assert.rejects(paySeller(payment, seller.id), {
      code: 'insufficient_capabilities_for_transfer',
    });
  });

  test('a birthday and an SSN are open questions from the start, but do not block yet', async () => {
    const seller = await createSeller('express');

    assert.deepEqual(asksForBirthdayOrSsn(needs(seller, 'currently_due')), []);
    assert.deepEqual(asksForBirthdayOrSsn(needs(seller, 'past_due')), []);
    assert.notDeepEqual(asksForBirthdayOrSsn(needs(seller, 'eventually_due')), []);
  });

  test('our server gets a secret to open the form and the banner', async () => {
    const seller = await createSeller('express');

    const session = await stripe.accountSessions.create({
      account: seller.id,
      components: { account_onboarding: { enabled: true }, notification_banner: { enabled: true } },
    });

    assert.ok(session.client_secret);
  });

  test('after the form was opened, our server cannot accept terms, write an SSN or change the type', async () => {
    const { id } = await createSeller('express');
    await stripe.accountSessions.create({
      account: id,
      components: { account_onboarding: { enabled: true } },
    });
    const accepted = { date: new Date().toISOString(), ip: '8.8.8.8', user_agent: 'test' };
    const change = (fields) => stripe.v2.core.accounts.update(id, fields);

    await Promise.all([
      assert.rejects(
        change({ identity: { attestations: { terms_of_service: { account: accepted } } } }),
        { code: 'tos_acceptance_on_behalf_not_allowed' },
      ),
      assert.rejects(
        change({
          identity: { individual: { id_numbers: [{ type: 'us_ssn_last_4', value: '0000' }] } },
        }),
        { code: 'forbidden' },
      ),
      assert.rejects(change({ dashboard: 'none' }), /cannot change dashboard/),
    ]);
  });
});

describe('stand-in seller (type "none", not Express)', { concurrency: true }, () => {
  test('transfers can be "active" while a birthday and an SSN are still open', async () => {
    const seller = await createStandInSeller(bankAccount('000123456789'));

    assert.equal(transfersStatus(seller), 'active');
    assert.deepEqual(asksForBirthdayOrSsn(needs(seller, 'currently_due')), []);
    assert.notDeepEqual(asksForBirthdayOrSsn(needs(seller, 'eventually_due')), []);
  });

  test('refund before a withdrawal: the seller gives back $20, the buyer receives $25', async () => {
    const [payment, seller] = await Promise.all([
      buy(),
      createStandInSeller(bankAccount('000123456789')),
    ]);
    const transfer = await paySeller(payment, seller.id);

    const reversal = await stripe.transfers.createReversal(transfer.id, {}, once());
    const refund = await stripe.refunds.create({ payment_intent: payment.id }, once());

    assert.equal(reversal.amount, 2000);
    assert.equal(refund.amount, 2500);
    assert.equal(refund.status, 'succeeded');
    assert.equal(await available(seller.id), 0);
  });

  test('refund after a withdrawal: the buyer receives $25, the seller owes $20, Stripe keeps its fee', async () => {
    const [payment, seller] = await Promise.all([
      buy(),
      createStandInSeller(bankAccount('000123456789')),
    ]);
    const transfer = await paySeller(payment, seller.id);
    const payout = await until(
      () =>
        stripe.payouts
          .create({ amount: 2000, currency: 'usd' }, { stripeAccount: seller.id })
          .catch((error) => error),
      (answer) => !(answer instanceof Error),
    );
    assert.ok(!(payout instanceof Error), payout.message);
    assert.equal(await available(seller.id), 0);

    await stripe.transfers.createReversal(transfer.id, {}, once());
    const refund = await stripe.refunds.create({ payment_intent: payment.id }, once());

    assert.equal(refund.amount, 2500);
    assert.equal(refund.status, 'succeeded');
    assert.equal(await available(seller.id), -2000);
    const [charged, returned] = await Promise.all([
      stripe.charges.retrieve(payment.latest_charge, { expand: ['balance_transaction'] }),
      stripe.balanceTransactions.retrieve(refund.balance_transaction),
    ]);
    assert.ok(charged.balance_transaction.fee > 0);
    assert.equal(returned.net, -2500, 'the card fee does not come back');
  });

  test('a closed bank account makes the payout fail, with a reason we can show', async () => {
    const [payment, seller] = await Promise.all([
      buy(),
      createStandInSeller(bankAccount('000111111113')),
    ]);
    await paySeller(payment, seller.id);
    const account = { stripeAccount: seller.id };

    const started = await until(
      () =>
        stripe.payouts.create({ amount: 1000, currency: 'usd' }, account).catch((error) => error),
      (answer) => !(answer instanceof Error),
    );
    assert.ok(!(started instanceof Error), started.message);
    const payout = await until(
      () => stripe.payouts.retrieve(started.id, {}, account),
      ({ status }) => status === 'failed',
    );

    assert.equal(payout.status, 'failed');
    assert.equal(payout.failure_code, 'account_closed');
  });
});

test('a buyer can dispute a payment, and Stripe opens a case', async () => {
  const payment = await buy('pm_card_createDispute');

  const disputes = await until(
    () => stripe.disputes.list({ payment_intent: payment.id }),
    ({ data }) => data.length > 0,
  );

  assert.equal(disputes.data.length, 1);
});
