// Stripe's own messages, from Stripe's test system to both of our doors. `stripe listen` brings them to this
// computer and signs them, like Stripe does for a real address. Nothing here asks Stripe by itself: what the
// database knows, it knows from a message. npm run test:stripe
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { after, before, describe, test } from 'node:test';

import { readSeller } from '../../supabase/functions/_shared/stripe.ts';
import { handleAccountEvent } from '../../supabase/functions/stripe-thin-webhook/handler.ts';
import { handleStripeWebhook } from '../../supabase/functions/stripe-webhook/handler.ts';
import { addBank, createSeller, maya, openOffice, paidSeller, stripe, until } from './practice.mjs';

/** The same names that a person selects at Stripe. Stripe knows no `payment_intent.*`. */
const wanted = JSON.parse(readFileSync(new URL('messages.json', import.meta.url), 'utf8'));

// The key goes through the environment, because every program on a computer can read the words of a command.
const env = { ...process.env, STRIPE_API_KEY: process.env.STRIPE_SECRET_KEY };
const secret = (() => {
  try {
    return execFileSync('stripe', ['listen', '--print-secret', '--skip-update'], {
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
})();
const skip = !secret && 'The Stripe CLI is missing: https://docs.stripe.com/stripe-cli/install';

const doors = {
  /** The office that gets the message, and every message that came. */
  '/stripe-webhook': { office: undefined, came: [] },
  '/stripe-thin-webhook': { office: undefined, came: [] },
};
const open = {
  '/stripe-webhook': (request, { ask }) =>
    handleStripeWebhook(request, {
      stripe,
      webhookSecret: secret,
      save: (event) =>
        ask('record_stripe_event_v1', {
          p_id: event.id,
          p_type: event.type,
          p_object_id: event.objectId,
          p_created_at: event.createdAt,
          p_livemode: event.livemode,
        }),
    }),
  '/stripe-thin-webhook': (request, { ask }) =>
    handleAccountEvent(request, {
      parse: (body, signature) => stripe.parseEventNotificationAsync(body, signature, secret),
      readAccount: (account) => readSeller(stripe, account),
      saveFacts: (account, facts, seenAt) =>
        ask('update_payout_account_v1', { p_account: account, p_facts: facts, p_seen_at: seenAt }),
    }),
};
const knock = (path, { body, signature }) => {
  const headers = signature ? { 'stripe-signature': signature } : {};
  const request = new Request(`https://example.com${path}`, { method: 'POST', headers, body });
  return open[path](request, doors[path].office);
};

const server = createServer(async (sent, answer) => {
  const parts = [];
  for await (const part of sent) parts.push(part);
  const door = doors[sent.url];
  const message = {
    body: Buffer.concat(parts).toString('utf8'),
    signature: sent.headers['stripe-signature'],
  };
  // Other tests use the same test system at the same time. Before an office is open, nobody listens.
  const { status } = door.office ? await knock(sent.url, message) : { status: 200 };
  if (door.office) door.came.push({ ...message, status });
  answer.writeHead(status).end();
});
const listeners = [];
async function listen(path, events) {
  const to = `http://127.0.0.1:${String(server.address().port)}${path}`;
  const program = spawn(
    'stripe',
    ['listen', '--skip-update', '--latest', '--events', events.join(), '--forward-to', to],
    { env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  listeners.push(program);
  // It says "Ready!" and then the secret. So nothing of it goes into our own output.
  await new Promise((resolve, reject) => {
    const read = (text) => String(text).includes('Ready!') && resolve();
    program.stdout.on('data', read);
    program.stderr.on('data', read);
    program.once('exit', () => reject(new Error(`"stripe listen" for ${path} stopped.`)));
  });
}

describe('messages of Stripe', { skip, concurrency: true }, () => {
  before(async () => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    await Promise.all(Object.entries(wanted).map(([name, events]) => listen(`/${name}`, events)));
  });
  after(() => {
    for (const program of listeners) program.kill();
    server.close();
  });

  test('a sale: held, a dispute, and a refund, known only from messages', async () => {
    const { came } = doors['/stripe-webhook'];
    const seller = await paidSeller('000123456789');
    doors['/stripe-webhook'].office = seller;
    const { db, pay, confirm, handOver, codeOf, stateOf, sale, jobsAgain } = seller;
    const one = async (sql, ...values) => Object.values((await db.query(sql, values)).rows[0])[0];
    /** The worker does what the messages asked for, until it is true. */
    const soon = (read, isDone, seconds = 60) =>
      until(async () => (await jobsAgain(), read()), isDone, seconds);

    // The buyer confirms, and the phone is closed at once. So no app asks for the answer.
    const exchange = await sale();
    await confirm((await pay(exchange)).clientSecret, 'pm_card_createDispute');
    assert.equal(
      await soon(
        () => stateOf(exchange),
        (now) => now === 'open held',
      ),
      'open held',
    );
    assert.deepEqual(await handOver(exchange, await codeOf(exchange)), { result: 'done' });

    // Card 4000000000000259: the bank of the buyer opens a dispute by itself.
    const disputed = () => one(`select app.balance_of('disputed')`).then(Number);
    assert.equal(await soon(disputed, (cents) => cents > 0), 4280);
    const dispute = await one('select stripe_id from app.disputes');
    await stripe.disputes.update(dispute, {
      evidence: { uncategorized_text: 'winning_evidence' },
      submit: true,
    });
    assert.equal(await soon(disputed, (cents) => cents === 0), 0, 'the bank gave it back');
    assert.equal(await one('select state from app.disputes'), 'won');

    // A refund of the first sale, which has no dispute.
    const number = await one('select number from app.exchanges where id = $1', seller.exchange);
    const refund = await one('select app.refund($1, 1000, 0, $2)', number, 'The lining was torn.');
    await soon(
      () =>
        one(
          `select count(*)::int from app.stripe_events where type like 'refund.%' and object_id =
        (select stripe_id from app.refunds where id = $1)`,
          refund,
        ),
      (count) => count > 0,
    );
    assert.equal(await one('select state from app.refunds where id = $1', refund), 'done');
    assert.equal(await one('select count(*)::int from app.ledger_problems()'), 0);

    // The door itself. The same message again, a changed one, and one without a signature.
    assert.ok(
      came.every(({ status }) => status === 200),
      'every real message was accepted',
    );
    const events = () => one('select count(*)::int from app.stripe_events');
    const before = await events();
    const [last] = came;
    assert.equal((await knock('/stripe-webhook', last)).status, 200);
    const changed = { ...last, body: last.body.replace('"livemode": false', '"livemode": true') };
    assert.notEqual(changed.body, last.body);
    assert.equal((await knock('/stripe-webhook', changed)).status, 400);
    assert.equal((await knock('/stripe-webhook', { body: last.body })).status, 400);
    assert.equal(await events(), before);
  });

  test('a seller finishes the questions, and our database learns it from a short message', async () => {
    const door = doors['/stripe-thin-webhook'];
    const { id } = await createSeller('none');
    const office = await openOffice(id);
    const transfers = async () =>
      (
        await office.db.query('select transfers from app.payout_accounts where student_id = $1', [
          maya,
        ])
      ).rows[0].transfers;
    await office.db.exec(
      `update app.payout_accounts set transfers = 'pending', seen_at = now() - interval '1 hour'`,
    );
    door.office = office;
    await stripe.v2.core.accounts.update(id, {
      identity: {
        attestations: {
          terms_of_service: {
            account: {
              date: new Date(Date.now() - 60_000).toISOString(),
              ip: '8.8.8.8',
              user_agent: 'test',
            },
          },
        },
      },
    });
    await addBank(id);
    assert.equal(await until(transfers, (now) => now === 'active', 90), 'active');

    assert.ok(
      door.came.every(({ status }) => status === 200),
      'every real message was accepted',
    );
    const [last] = door.came;
    const changed = { ...last, body: `${last.body} ` };
    assert.equal((await knock('/stripe-thin-webhook', changed)).status, 400);
  });
});
