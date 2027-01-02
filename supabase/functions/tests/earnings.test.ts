import assert from 'node:assert/strict';
import { test } from 'node:test';

import Stripe from 'stripe';

import {
  factsOf,
  readSeller,
  sellerDetails,
  stripeFor,
  type Bank,
  type SellerAtStripe,
} from '../_shared/stripe.ts';
import { handleConnectSession } from '../connect-session/handler.ts';
import { handleEarningsCheck } from '../earnings-check/handler.ts';
import { handleAccountEvent } from '../stripe-thin-webhook/handler.ts';

type Entry = { awaiting_action_from: 'user' | 'stripe'; description: string };
const bank: Bank = { id: 'ba_1', name: 'Example Bank', last4: '6789' };
const accountFrom = (
  transfers = 'active',
  payouts = 'active',
  entries: Entry[] = [],
  more: object = {},
) =>
  ({
    bank,
    account: {
      id: 'acct_1',
      closed: false,
      configuration: {
        recipient: {
          capabilities: {
            stripe_balance: {
              stripe_transfers: { status: transfers },
              payouts: { status: payouts },
            },
          },
        },
      },
      requirements: { entries, summary: { minimum_deadline: { status: 'eventually_due' } } },
      ...more,
    },
  }) as unknown as SellerAtStripe;
const student: Entry = { awaiting_action_from: 'user', description: 'external_account' };
const stripeWorks: Entry = { awaiting_action_from: 'stripe', description: 'identity.individual' };
const post = (body = '{}', headers: Record<string, string> = {}) =>
  new Request('https://example.com', { method: 'POST', body, headers });
const answerOf = async (response: Response) => [response.status, await response.json()];

test('a test key never works in production, and a live key never works anywhere else', () => {
  assert.ok(stripeFor('sk_test_x', 'local'));
  assert.ok(stripeFor('rk_test_x', 'staging'));
  assert.ok(stripeFor('rk_live_x', 'production'));
  assert.throws(() => stripeFor('sk_live_x', 'staging'), /live key/);
  assert.throws(() => stripeFor('rk_live_x', 'local'), /live key/);
  assert.throws(() => stripeFor('sk_test_x', 'production'), /test key/);
  assert.throws(() => stripeFor('sk_test_x', 'somewhere'), /APP_ENV/);
  assert.throws(() => stripeFor('pk_test_x', 'local'), /secret key/);
});

test('the facts of an account: who has something to do, and until when', () => {
  assert.deepEqual(factsOf(accountFrom()), {
    transfers: 'active',
    payouts: 'active',
    waits_for_student: false,
    waits_for_stripe: false,
    is_closed: false,
    asks: [],
    deadline: null,
    bank: 'ba_1',
  });
  const open = factsOf(accountFrom('active', 'pending', [student, stripeWorks]));
  assert.deepEqual(
    [open.waits_for_student, open.waits_for_stripe, open.payouts],
    [true, true, 'pending'],
  );
  const late = accountFrom('active', 'active', [student], {
    closed: true,
    requirements: {
      entries: [student],
      summary: { minimum_deadline: { status: 'currently_due', time: '2027-03-01T00:00:00Z' } },
    },
  });
  assert.deepEqual(
    [factsOf(late).is_closed, factsOf(late).deadline],
    [true, '2027-03-01T00:00:00Z'],
  );
});

test('open questions become a few words of ours, each once', () => {
  const ask = (description: string): Entry => ({ awaiting_action_from: 'user', description });
  const { asks } = factsOf(
    accountFrom('active', 'active', [
      ask('identity.individual.date_of_birth.day'),
      ask('identity.individual.date_of_birth.month'),
      ask('identity.individual.id_numbers.us_ssn_last_4'),
      ask('identity.individual.documents.primary_verification.front_back.front'),
      ask('identity.individual.surname'),
      ask('identity.attestations.terms_of_service.account.date'),
      ask('something.new.at.stripe'),
      stripeWorks,
    ]),
  );
  assert.deepEqual(asks, ['birthday', 'name', 'other', 'photo_id', 'tax_number', 'terms']);
});

test('without an answer about transfers or questions, nobody is ready', () => {
  const account = { id: 'acct_1', closed: false } as unknown as Stripe.V2.Core.Account;
  assert.deepEqual(factsOf({ account, bank: null }), {
    transfers: 'restricted',
    payouts: 'restricted',
    waits_for_student: true,
    waits_for_stripe: false,
    is_closed: false,
    asks: [],
    deadline: null,
    bank: null,
  });
});

const maya = { email: 'maya@example.edu', first_name: 'Maya', last_name: 'Example' };

test('the seller account has exactly the setup that we chose', () => {
  assert.deepEqual(sellerDetails(maya), {
    contact_email: 'maya@example.edu',
    display_name: 'Maya Example',
    dashboard: 'express',
    defaults: {
      currency: 'usd',
      responsibilities: { fees_collector: 'application', losses_collector: 'application' },
      profile: {
        business_url: 'https://bartrinc.com',
        product_description: 'Sells, swaps and lends used clothes to other students on campus.',
      },
    },
    identity: {
      country: 'US',
      entity_type: 'individual',
      individual: { given_name: 'Maya', surname: 'Example', email: 'maya@example.edu' },
    },
    configuration: {
      recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
    },
  });
  // Only Stripe's own form asks for these.
  assert.doesNotMatch(JSON.stringify(sellerDetails(maya)), /ssn|id_number|birth|bank|attestation/i);
});

function session(changes: Partial<Parameters<typeof handleConnectSession>[1]> = {}) {
  const log: string[] = [];
  let saved: string | null = null;
  const handle = (request = post()) =>
    handleConnectSession(request, {
      studentOf: async () => 'student-1',
      begin: async () => (saved ? { account: saved } : { account: null, ...maya }),
      createAccount: async (details, key) => (
        log.push(`create ${details.display_name} ${key}`),
        'acct_new'
      ),
      saveAccount: async (_student, account) => (saved ??= account),
      openForm: async (account) => (log.push(`open ${account}`), 'secret_of_the_form'),
      ...changes,
    });
  return { log, handle };
}

test('"Begin" makes one account, and the next time opens the same one', async () => {
  const { log, handle } = session();
  assert.deepEqual(await answerOf(await handle()), [200, { clientSecret: 'secret_of_the_form' }]);
  // An account id from a phone is never read.
  assert.equal((await handle(post('{"account":"acct_of_somebody_else"}'))).status, 200);
  assert.deepEqual(log, [
    'create Maya Example payout-account:student-1',
    'open acct_new',
    'open acct_new',
  ]);
});

test('two taps at the same moment open the account that was saved first', async () => {
  const { log, handle } = session({ saveAccount: async () => 'acct_first' });
  await handle();
  assert.equal(log.at(-1), 'open acct_first');
});

test('a guest, a closed switch and a silent Stripe each get a short word', async () => {
  const guest = session({ studentOf: async () => null });
  assert.deepEqual(await answerOf(await guest.handle()), [401, { error: 'signed_out' }]);
  const closed = session({ begin: () => Promise.reject(new Error('earnings_closed')) });
  assert.deepEqual(await answerOf(await closed.handle()), [400, { error: 'earnings_closed' }]);
  const silent = session({
    createAccount: () => Promise.reject(new Error('connect ETIMEDOUT 10.0.0.1 key sk_test_1')),
  });
  assert.deepEqual(await answerOf(await silent.handle()), [503, { error: 'stripe_away' }]);
  assert.deepEqual(silent.log, []);
  const get = new Request('https://example.com');
  assert.deepEqual(await answerOf(await session().handle(get)), [405, { error: 'use_post' }]);
});

function check(changes: Partial<Parameters<typeof handleEarningsCheck>[1]> = {}) {
  const saved: unknown[] = [];
  const handle = () =>
    handleEarningsCheck(post(), {
      studentOf: async () => 'student-1',
      accountOf: async () => 'acct_1',
      readAccount: async () => accountFrom(),
      saveFacts: async (account, facts) => (
        saved.push([account, facts.transfers, facts.bank]),
        'ready'
      ),
      ...changes,
    });
  return { saved, handle };
}

test('the app asks for the state, and we ask Stripe, not our memory', async () => {
  const { saved, handle } = check();
  assert.deepEqual(await answerOf(await handle()), [
    200,
    { state: 'ready', bank: { name: 'Example Bank', last4: '6789' } },
  ]);
  assert.deepEqual(saved, [['acct_1', 'active', 'ba_1']]);
});

test('no account is "not started", and no answer from Stripe is never "ready"', async () => {
  const none = check({ accountOf: async () => null });
  assert.deepEqual(await answerOf(await none.handle()), [200, { state: 'not_started' }]);
  const silent = check({ readAccount: () => Promise.reject(new Error('no answer')) });
  assert.deepEqual(await answerOf(await silent.handle()), [503, { error: 'stripe_away' }]);
  assert.deepEqual(silent.saved, []);
});

test('the bank account is always part of the answer: the one that Stripe uses first', async () => {
  const read = (data: object[]) =>
    readSeller(
      {
        v2: { core: { accounts: { retrieve: async () => ({ id: 'acct_1' }) } } },
        accounts: { listExternalAccounts: async () => ({ data }) },
      } as unknown as Stripe,
      'acct_1',
    );
  const old = { id: 'ba_1', object: 'bank_account', bank_name: 'Old', last4: '1111' };
  const used = { ...old, id: 'ba_2', bank_name: 'New', last4: '2222', default_for_currency: true };
  const card = { id: 'card_1', object: 'card', brand: 'Visa', last4: '3333' };
  assert.deepEqual((await read([old, used])).bank, { id: 'ba_2', name: 'New', last4: '2222' });
  assert.deepEqual((await read([old])).bank, { id: 'ba_1', name: 'Old', last4: '1111' });
  assert.deepEqual((await read([card])).bank, { id: 'card_1', name: 'Visa', last4: '3333' });
  assert.equal((await read([])).bank, null);
});

const stripe = new Stripe('sk_test_example');
const secret = 'whsec_example';
async function event(type: string, signedWith = secret) {
  const body = JSON.stringify({
    id: 'evt_1',
    object: 'v2.core.event',
    type,
    created: '2027-01-15T08:00:00.000Z',
    livemode: false,
    related_object: { id: 'acct_1', type: 'v2.core.account', url: '/v2/core/accounts/acct_1' },
  });
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({
    payload: body,
    secret: signedWith,
  });
  return post(body, { 'stripe-signature': signature });
}
function inbox(save: () => Promise<string | null> = async () => 'ready') {
  const saved: string[] = [];
  const handle = (request: Request) =>
    handleAccountEvent(request, {
      parse: (body, signature) => stripe.parseEventNotificationAsync(body, signature, secret),
      readAccount: async () => accountFrom(),
      saveFacts: async (account) => (saved.push(account), save()),
    });
  return { saved, handle };
}

test('every event about an account makes us read this account again', async () => {
  const { saved, handle } = inbox();
  for (const type of [
    'v2.core.account.updated',
    'v2.core.account.closed',
    'v2.core.account[requirements].updated',
    'v2.core.account[configuration.recipient].capability_status_updated',
  ]) {
    assert.equal((await handle(await event(type))).status, 200);
  }
  assert.deepEqual(saved, ['acct_1', 'acct_1', 'acct_1', 'acct_1']);
});

test('a wrong signature, no signature and other events change nothing', async () => {
  const { saved, handle } = inbox();
  assert.equal((await handle(await event('v2.core.account.updated', 'whsec_other'))).status, 400);
  assert.equal((await handle(post('{}'))).status, 400);
  assert.equal((await handle(await event('v2.core.event_destination.ping'))).status, 200);
  assert.deepEqual(saved, []);
});

test('when the database does not answer, Stripe sends the event again', async () => {
  const { handle } = inbox(() => Promise.reject(new Error('down')));
  assert.equal((await handle(await event('v2.core.account.updated'))).status, 500);
});
