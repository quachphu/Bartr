// Proves what a seller must set up and who carries a loss, against the real Stripe test system. No real money moves.
// npm run test:stripe
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

import Stripe from 'stripe';

const key = process.env.STRIPE_SECRET_KEY ?? '';
if (!/^[sr]k_test_/.test(key)) {
  throw new Error('This needs a Stripe TEST key in supabase/functions/.env. Never use a live key.');
}
const stripe = new Stripe(key, { apiVersion: '2026-12-16.endive' });
const once = () => ({ idempotencyKey: randomUUID() });
const include = ['configuration.recipient', 'requirements'];

// The real app uses "express". Only Stripe's own form can finish that type, so the tests that need a
// finished seller use "none", where a script may fill in Stripe's test person.
const createSeller = (dashboard) =>
  stripe.v2.core.accounts.create({
    contact_email: 'seller@example.com',
    display_name: 'Test Student',
    dashboard,
    defaults: {
      currency: 'usd',
      responsibilities: { fees_collector: 'application', losses_collector: 'application' },
      profile: {
        business_url: 'https://accessible.stripe.com',
        product_description: 'Sells used clothes to other students',
      },
    },
    identity: {
      country: 'US',
      entity_type: 'individual',
      individual: { given_name: 'Test', surname: 'Student', email: 'seller@example.com' },
    },
    configuration: {
      recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
    },
    include,
  });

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

async function createReadySeller(bank) {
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
const bankAccount = (accountNumber) => ({
  object: 'bank_account',
  country: 'US',
  currency: 'usd',
  routing_number: '110000000',
  account_number: accountNumber,
});

describe('sellers', { concurrency: true }, () => {
  test('a buyer can pay before the seller has set up anything, and the money waits', async () => {
    const [payment, seller] = await Promise.all([buy(), createSeller('express')]);

    assert.equal(payment.status, 'succeeded');
    assert.notEqual(transfersStatus(seller), 'active');
    await assert.rejects(paySeller(payment, seller.id), {
      code: 'insufficient_capabilities_for_transfer',
    });
  });

  test('the first questions do not include a birthday or a Social Security number', async () => {
    const seller = await createSeller('express');

    assert.deepEqual(asksForBirthdayOrSsn(needs(seller, 'currently_due')), []);
  });

  test('a seller can be "active" while Stripe does not know who the person is, so we check more', async () => {
    const seller = await createReadySeller(bankAccount('000123456789'));

    assert.equal(transfersStatus(seller), 'active');
    assert.notDeepEqual(asksForBirthdayOrSsn(needs(seller, 'eventually_due')), []);
  });

  test('after an Express seller opens the form, our server cannot accept terms, write an SSN or change the type', async () => {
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

  test('a refund after the seller withdrew leaves a debt that BARTR must cover', async () => {
    const [payment, seller] = await Promise.all([
      buy(),
      createReadySeller(bankAccount('000123456789')),
    ]);
    const account = { stripeAccount: seller.id };
    const transfer = await paySeller(payment, seller.id);
    const payout = await until(
      () =>
        stripe.payouts.create({ amount: 2000, currency: 'usd' }, account).catch((error) => error),
      (answer) => !(answer instanceof Error),
    );
    assert.ok(!(payout instanceof Error), payout.message);

    await stripe.transfers.createReversal(transfer.id, {}, once());

    const balance = await stripe.balance.retrieve({}, account);
    assert.equal(balance.available[0].amount, -2000);
  });

  test('the app can open the Stripe form and the banner for this seller', async () => {
    const seller = await createSeller('express');

    const session = await stripe.accountSessions.create({
      account: seller.id,
      components: { account_onboarding: { enabled: true }, notification_banner: { enabled: true } },
    });

    assert.ok(session.client_secret);
  });

  test('terms and a bank account are enough to receive money, and a refund takes it back', async () => {
    // Stripe keeps its fee after a refund, so BARTR needs some money of its own in the balance.
    await buy();
    const [payment, seller] = await Promise.all([
      buy(),
      createReadySeller(bankAccount('000123456789')),
    ]);
    assert.equal(transfersStatus(seller), 'active');
    assert.deepEqual(asksForBirthdayOrSsn(needs(seller, 'currently_due')), []);

    const transfer = await paySeller(payment, seller.id);
    // The order matters: a refund is refused when the money is still with the seller.
    const reversal = await stripe.transfers.createReversal(transfer.id, {}, once());
    const refund = await stripe.refunds.create({ payment_intent: payment.id }, once());

    assert.equal(refund.amount, 2500);
    assert.equal(reversal.amount, 2000);
  });

  test('a closed bank account makes the payout fail, with a reason we can show', async () => {
    const [payment, seller] = await Promise.all([
      buy(),
      createReadySeller(bankAccount('000111111113')),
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

  test('a buyer can dispute a payment, and Stripe opens a case', async () => {
    const payment = await buy('pm_card_createDispute');

    const disputes = await until(
      () => stripe.disputes.list({ payment_intent: payment.id }),
      ({ data }) => data.length > 0,
    );

    assert.equal(disputes.data.length, 1);
  });
});
