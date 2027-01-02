import assert from 'node:assert/strict';
import { test } from 'node:test';

import Stripe from 'stripe';

import { payoutFactsOf } from '../_shared/stripe.ts';
import { handleStripePage } from '../stripe-page/handler.ts';
import { tasks } from '../worker/tasks.ts';

type Call = [string, ...unknown[]];

/** Our database and Stripe, as two lists of what was asked. Each part can be replaced. */
function office(
  doors: Record<string, unknown> = {},
  stripeDoes: Record<string, (...all: unknown[]) => unknown> = {},
) {
  const calls: Call[] = [];
  const stripeCalls: Call[] = [];
  const at =
    (name: string, answer: unknown) =>
    async (...all: unknown[]) => {
      stripeCalls.push([name, ...all]);
      return stripeDoes[name] ? stripeDoes[name](...all) : answer;
    };
  const stripe = {
    balanceSettings: { update: at('settings', {}) },
    transfers: {
      create: at('transfer', { id: 'tr_new' }),
      createReversal: at('cost', { id: 'trr_new' }),
    },
    payouts: {
      create: at('payout', { id: 'po_new', status: 'pending', arrival_date: 1_800_000_000 }),
      retrieve: at('read', { id: 'po_1', status: 'paid', arrival_date: 1_800_000_000 }),
    },
  } as unknown as Stripe;
  const ask = async <Answer>(name: string, values: Record<string, unknown>) => {
    calls.push([name, values]);
    return doors[name] as Answer;
  };
  return { calls, stripeCalls, names: () => calls.map(([name]) => name), work: tasks(stripe, ask) };
}
const no = (code: string) => () => {
  throw new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    message: 'A long text with acct_1',
    code,
    statusCode: 400,
  } as never);
};
const silence = () => {
  throw new Stripe.errors.StripeConnectionError({ message: 'no answer' } as never);
};

const transfer = {
  id: 't1',
  state: 'waiting',
  cents: 3800,
  account: 'acct_1',
  charge: 'ch_1',
  exchange_id: 'e1',
  refusals: 0,
};
test('the part of the seller: first our rules for the account, then exactly one transfer', async () => {
  const { calls, stripeCalls, work } = office({ transfer_to_send_v1: transfer });
  await work.send_money({ transfer: 't1' });
  assert.deepEqual(stripeCalls, [
    [
      'settings',
      {
        payments: { debit_negative_balances: false, payouts: { schedule: { interval: 'manual' } } },
      },
      { stripeAccount: 'acct_1' },
    ],
    [
      'transfer',
      {
        amount: 3800,
        currency: 'usd',
        destination: 'acct_1',
        metadata: { transfer: 't1' },
        source_transaction: 'ch_1',
        transfer_group: 'e1',
      },
      { idempotencyKey: 'transfer:t1:0' },
    ],
  ]);
  assert.deepEqual(calls.at(-1), ['transfer_sent_v1', { p_transfer: 't1', p_stripe_id: 'tr_new' }]);
});

test('a cost that goes back has no payment behind it', async () => {
  const back = { ...transfer, charge: null, exchange_id: null };
  const { stripeCalls, work } = office({ transfer_to_send_v1: back });
  await work.send_money({ transfer: 't1' });
  const [, details] = stripeCalls[1] ?? [];
  assert.deepEqual(Object.keys(details as object).sort(), [
    'amount',
    'currency',
    'destination',
    'metadata',
  ]);
});

test('a transfer that was sent is never sent again', async () => {
  const { stripeCalls, work } = office({ transfer_to_send_v1: { ...transfer, state: 'sent' } });
  await work.send_money({ transfer: 't1' });
  assert.deepEqual(stripeCalls, []);
});

test('without the rules for the account, no money is sent', async () => {
  const { names, stripeCalls, work } = office(
    { transfer_to_send_v1: transfer },
    { settings: no('x') },
  );
  await assert.rejects(work.send_money({ transfer: 't1' }));
  assert.equal(stripeCalls.length, 1);
  assert.deepEqual(names(), ['transfer_to_send_v1']);
});

test('a clear "no" gives the next try a new key. Silence never does', async () => {
  const refused = office(
    { transfer_to_send_v1: transfer },
    { transfer: no('balance_insufficient') },
  );
  await assert.rejects(refused.work.send_money({ transfer: 't1' }), /^Error: stripe_refused$/);
  assert.deepEqual(refused.calls.at(-1), ['stripe_refused_v1', { p_what: 'transfer', p_id: 't1' }]);
  const silent = office({ transfer_to_send_v1: transfer }, { transfer: silence });
  await assert.rejects(silent.work.send_money({ transfer: 't1' }));
  assert.deepEqual(silent.names(), ['transfer_to_send_v1']);
  const again = office({ transfer_to_send_v1: { ...transfer, refusals: 2 } });
  await again.work.send_money({ transfer: 't1' });
  assert.deepEqual(again.stripeCalls[1]?.[2], { idempotencyKey: 'transfer:t1:2' });
});

const withdrawal = {
  id: 'w1',
  state: 'waiting',
  stripe_id: null,
  bank_cents: 4800,
  account: 'acct_1',
  refusals: 0,
  costs: [
    { id: 'c1', transfer: 'tr_1', cents: 150, stripe_id: null },
    { id: 'c2', transfer: 'tr_2', cents: 50, stripe_id: 'trr_2' },
  ],
};
test('a withdrawal: first the bank, then the cost, and each only once', async () => {
  const { stripeCalls, names, work } = office({ withdrawal_to_send_v1: withdrawal });
  await work.send_withdrawal({ withdrawal: 'w1' });
  assert.deepEqual(stripeCalls, [
    [
      'payout',
      {
        amount: 4800,
        currency: 'usd',
        statement_descriptor: 'BARTR',
        metadata: { withdrawal: 'w1' },
      },
      { stripeAccount: 'acct_1', idempotencyKey: 'withdrawal:w1:0' },
    ],
    [
      'cost',
      'tr_1',
      { amount: 150, metadata: { cost: 'c1', withdrawal: 'w1' } },
      { idempotencyKey: 'cost:c1' },
    ],
  ]);
  assert.deepEqual(names(), ['withdrawal_to_send_v1', 'update_withdrawal_v1', 'cost_taken_v1']);
});

test('stopped between the bank and the cost: the next time does only the rest', async () => {
  const half = { ...withdrawal, state: 'sent', stripe_id: 'po_1' };
  const { stripeCalls, work } = office({ withdrawal_to_send_v1: half });
  await work.send_withdrawal({ withdrawal: 'w1' });
  assert.deepEqual(
    stripeCalls.map(([name]) => name),
    ['cost'],
  );
  const over = office({ withdrawal_to_send_v1: { ...half, state: 'returned' } });
  await over.work.send_withdrawal({ withdrawal: 'w1' });
  assert.deepEqual(over.stripeCalls, []);
});

test('the money is not there yet: wait. Another clear "no": everything goes back to the student', async () => {
  const early = office(
    { withdrawal_to_send_v1: withdrawal },
    { payout: no('balance_insufficient') },
  );
  await assert.rejects(early.work.send_withdrawal({ withdrawal: 'w1' }), /stripe_refused/);
  assert.deepEqual(early.names(), ['withdrawal_to_send_v1', 'stripe_refused_v1']);

  const closed = office(
    { withdrawal_to_send_v1: withdrawal },
    { payout: no('payouts_not_allowed') },
  );
  await closed.work.send_withdrawal({ withdrawal: 'w1' });
  const [name, values] = closed.calls.at(-1) ?? [];
  assert.equal(name, 'update_withdrawal_v1');
  assert.deepEqual((values as { p_facts: unknown }).p_facts, {
    stripe_id: null,
    status: 'refused',
    arrives_on: null,
    why: 'payouts_not_allowed',
  });
  assert.equal(closed.stripeCalls.length, 1, 'and no cost is taken');

  const silent = office({ withdrawal_to_send_v1: withdrawal }, { payout: silence });
  await assert.rejects(silent.work.send_withdrawal({ withdrawal: 'w1' }));
  assert.deepEqual(silent.names(), ['withdrawal_to_send_v1'], 'silence is not an answer');
});

test('the facts of a payout, and the daily work', async () => {
  const { calls, work } = office({
    withdrawal_at_stripe_v1: { account: 'acct_1', stripe_id: 'po_1' },
  });
  await work.read_withdrawal({ withdrawal: 'w1' });
  assert.equal((calls.at(-1)?.[1] as { p_facts: { status: string } }).p_facts.status, 'paid');
  await work.daily();
  assert.equal(calls.at(-1)?.[0], 'daily_v1');
  assert.deepEqual(
    payoutFactsOf({
      id: 'po_1',
      status: 'failed',
      arrival_date: 1_800_000_000,
      failure_code: 'account_closed',
    } as unknown as Stripe.Payout),
    {
      stripe_id: 'po_1',
      status: 'failed',
      arrives_on: '2027-01-15T08:00:00.000Z',
      why: 'account_closed',
    },
  );
});

const page = (changes: Partial<Parameters<typeof handleStripePage>[1]> = {}, method = 'POST') =>
  handleStripePage(new Request('https://example.com', { method }), {
    studentOf: async () => 'student-1',
    accountOf: async () => 'acct_1',
    openPage: async (account) => `https://connect.stripe.com/express/${account}`,
    ...changes,
  });
const answerOf = async (response: Response) => [response.status, await response.json()];

test("Stripe's own page opens only for the student who owns the account", async () => {
  assert.deepEqual(await answerOf(await page()), [
    200,
    { url: 'https://connect.stripe.com/express/acct_1' },
  ]);
  const guest = page({ studentOf: async () => null });
  assert.deepEqual(await answerOf(await guest), [401, { error: 'signed_out' }]);
  const none = page({ accountOf: async () => null });
  assert.deepEqual(await answerOf(await none), [400, { error: 'earnings_first' }]);
  const silent = page({ openPage: () => Promise.reject(new Error('acct_1 has no login')) });
  assert.deepEqual(await answerOf(await silent), [503, { error: 'stripe_away' }]);
  assert.equal((await page({}, 'GET')).status, 405);
});
