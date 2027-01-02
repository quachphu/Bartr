// A whole BARTR for the tests against Stripe: our real server functions, our real database rules, and Stripe's real
// test system. Only the phone is missing, so `confirm` does what the payment sheet does. No real money moves.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

import {
  factsOf,
  makePayer,
  readPayment,
  readSeller,
  sellerDetails,
  startHold,
  stripeFor,
  takePayment,
  useCard,
} from '../../supabase/functions/_shared/stripe.ts';
import { handleHandoff } from '../../supabase/functions/handoff/handler.ts';
import { handlePaymentCheck } from '../../supabase/functions/payment-check/handler.ts';
import { handlePayment } from '../../supabase/functions/payment/handler.ts';
import { handleWork } from '../../supabase/functions/worker/handler.ts';
import { tasks } from '../../supabase/functions/worker/tasks.ts';
import { openDatabase } from '../../supabase/tests/local-database.mjs';

const key = process.env.STRIPE_SECRET_KEY ?? '';
if (!/^[sr]k_test_/.test(key)) {
  throw new Error('This needs a Stripe TEST key in supabase/functions/.env. Never use a live key.');
}
export const stripe = stripeFor(key, 'local');
export const maya = 'a0000000-0000-4000-8000-000000000001';
export const noor = 'a0000000-0000-4000-8000-000000000002';
const campus = 'c0000000-0000-4000-8000-000000000001';

/** Asks again until it is true, at most `seconds`. */
export async function until(read, isDone, seconds = 40) {
  const end = Date.now() + seconds * 1000;
  let value = await read();
  while (!isDone(value) && Date.now() < end) {
    await wait(2000);
    value = await read();
  }
  return value;
}

// The real app uses "express". Only a person can finish that type, in Stripe's own form. Tests that need a finished
// seller use a STAND-IN with "none", which a script may fill in. They are a good sign for Express, not a proof.
// The proof is docs/engineering/express-device-test.md. The rest of the setup is the one that our server sends.
const person = { email: 'seller@example.com', first_name: 'Test', last_name: 'Student' };
const include = ['configuration.recipient', 'requirements'];
export const createSeller = (dashboard, options) =>
  stripe.v2.core.accounts.create({ ...sellerDetails(person), dashboard, include }, options);
export const transfersStatus = (seller) =>
  seller.configuration.recipient.capabilities.stripe_balance.stripe_transfers.status;
/** Stripe's test numbers for a bank. 000111111113 is a closed account. */
export const addBank = (seller, accountNumber = '000123456789') =>
  stripe.accounts.createExternalAccount(seller, {
    external_account: {
      object: 'bank_account',
      country: 'US',
      currency: 'usd',
      routing_number: '110000000',
      account_number: accountNumber,
    },
  });
export async function createStandInSeller(accountNumber) {
  const { id } = await createSeller('none');
  const accepted = {
    date: new Date(Date.now() - 60_000).toISOString(),
    ip: '8.8.8.8',
    user_agent: 'test',
  };
  await stripe.v2.core.accounts.update(id, {
    identity: { attestations: { terms_of_service: { account: accepted } } },
  });
  await addBank(id, accountNumber);
  return until(
    () => stripe.v2.core.accounts.retrieve(id, { include }),
    (seller) => transfersStatus(seller) === 'active',
  );
}

/** Maya sells and Noor buys, with a database of their own. `account`: Maya's account at Stripe. */
export async function openOffice(account = 'acct_made_up') {
  const db = await openDatabase();
  await db.exec(`
    insert into app.price_rules (kind, percent_hundredths, fixed_cents) values ('purchase', 1000, 100), ('withdrawal', 0, 200), ('loan', 0, 300);
    insert into app.reserve_rule (floor_cents) values (1000);
    select app.post_entry('company_money', 'test', '[{"account": "stripe_balance", "cents": 50000}, {"account": "company_paid_in", "cents": -50000}]');
    update app.feature_flags set is_on = true where name in ('paid_deals', 'borrowing');
    update app.limits set most = 1000000 where name like 'month_cents%';
    insert into app.campuses (id, name, short_name, is_open) values ('${campus}', 'Example State University', 'Example', true);
    insert into auth.users (id, email, email_confirmed_at) values
      ('${maya}', 'maya@example.edu', now()), ('${noor}', 'noor@example.edu', now());
    insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
      ('${maya}', '${campus}', 'Maya', 'Example', 'Maya', 'maya.wears', now()),
      ('${noor}', '${campus}', 'Noor', 'Example', 'Noor', 'noor.wears', now());
    insert into app.payout_accounts (student_id, stripe_account_id) values ('${maya}', '${account}');
    select api.update_payout_account_v1('${account}', '{"transfers": "active", "payouts": "active", "waits_for_student": false,
      "waits_for_stripe": false, "is_closed": false, "deadline": null, "asks": []}', now());
  `);

  /** Runs one function with the rights of our server, or of a student. */
  async function call(name, values, student) {
    const names = Object.keys(values);
    const given = names.map((key, index) => `${key} => $${String(index + 1)}`).join(', ');
    return db.transaction(async (step) => {
      await step.query(
        `select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`,
        [student ?? '', JSON.stringify(student ? { sub: student } : {})],
      );
      await step.exec(`set local role ${student ? 'authenticated' : 'service_role'}`);
      const { rows } = await step.query(
        `select api.${name}(${given}) as answer`,
        names.map((key) => values[key]),
      );
      return rows[0]?.answer;
    });
  }
  const ask = (name, values = {}) => call(name, values);

  const saveFacts = (intent, facts, seenAt) =>
    ask('update_payment_v1', { p_intent: intent, p_facts: facts, p_seen_at: seenAt });
  const post = (body) =>
    new Request('https://example.com', { method: 'POST', body: JSON.stringify(body) });
  const pay = async (exchange, total = 4280) => {
    const answer = await handlePayment(
      post({ exchange_id: exchange, total_cents: total, agreed: true }),
      {
        studentOf: async () => noor,
        begin: (student, id, cents, agreed) =>
          ask('begin_payment_v1', {
            p_student: student,
            p_exchange: id,
            p_total_cents: cents,
            p_agreed: agreed,
          }),
        payer: async (student) =>
          ask('save_payer_v1', {
            p_student: student,
            // A new database has the same students again, so Stripe must not find the borrower of an older run.
            p_customer: await makePayer(stripe, `${student} ${randomUUID()}`, 'noor@example.edu'),
          }),
        use: ({ id, card }, intent) => useCard(stripe, intent, card, { alone: false, once: id }),
        start: (payment) => startHold(stripe, payment),
        saveIntent: (payment, intent) =>
          ask('save_payment_intent_v1', { p_payment: payment, p_intent: intent }),
        read: (intent) => readPayment(stripe, intent),
        saveFacts,
      },
    );
    return answer.json();
  };
  const check = async (exchange) => {
    const answer = await handlePaymentCheck(post({ exchange_id: exchange }), {
      studentOf: async () => noor,
      intentOf: (student, id) => ask('payment_intent_v1', { p_student: student, p_exchange: id }),
      read: (intent) => readPayment(stripe, intent),
      saveFacts,
    });
    return (await answer.json()).state;
  };
  const handOver = async (exchange, code, take = (intent) => takePayment(stripe, intent)) => {
    const answer = await handleHandoff(post({ exchange_id: exchange, code }), {
      studentOf: async () => noor,
      begin: (student, id, given) =>
        ask('begin_handoff_v1', { p_student: student, p_exchange: id, p_code: given }),
      take,
      saveFacts,
    });
    return answer.json();
  };
  /** What the clock of the database does each minute. */
  const work = async (plans = false) => {
    const secret = 'a-made-up-worker-secret-of-32-letters';
    const answer = await handleWork(
      new Request('https://example.com', {
        method: 'POST',
        headers: { authorization: `Bearer ${secret}` },
      }),
      {
        secret,
        // A made-up seller has no account at Stripe, so nobody reads it there.
        plan: async () => plans && ask('plan_work_v1'),
        claim: (most) => ask('claim_jobs_v1', { p_most: most }),
        finish: (id, attempt, problem) =>
          ask('finish_job_v1', { p_id: id, p_try: attempt, p_problem: problem }),
        work: tasks(stripe, ask),
      },
    );
    return answer.json();
  };

  /** Noor offered to buy a new item, and Maya said yes. */
  async function sale() {
    const id = randomUUID();
    await db.query(
      `insert into app.items (id, owner_id, campus_id, request_key, title, type, size, color, condition, price_cents)
     values ($1, $2, $3, $1, 'Camel wool coat', 'Coat', 'S', 'Brown', 'Good', 3800)`,
      [id, maya, campus],
    );
    const wish = { p_key: id, p_item_id: id, p_total_cents: 4280, p_message: '' };
    const offer = await call('offer_to_buy_v1', wish, noor);
    const yes = { p_offer_id: offer.id, p_accept: true };
    return (await call('answer_offer_v1', yes, maya)).exchange_id;
  }
  /** Noor borrows a new item for three days, and today is the day of the pickup. Both confirmed the photos. */
  async function loan() {
    const id = randomUUID();
    await db.query(
      `insert into app.items (id, owner_id, campus_id, request_key, title, type, size, color, condition, lend_cents, value_cents, lend_hours)
     values ($1, $2, $3, $1, 'Black slip dress', 'Dress', 'S', 'Black', 'Good', 400, 3000, 72)`,
      [id, maya, campus],
    );
    const { rows } = await db.query(
      `select (app.today($1) + 2)::text as first, (app.today($1) + 4)::text as last`,
      [campus],
    );
    const wish = {
      p_key: id,
      p_item_id: id,
      p_first_day: rows[0].first,
      p_last_day: rows[0].last,
      p_total_cents: 700,
      p_message: '',
    };
    const offer = await call('request_loan_v1', wish, noor);
    const yes = { p_offer_id: offer.id, p_accept: true };
    const { exchange_id: exchange } = await call('answer_offer_v1', yes, maya);
    await pass(
      exchange,
      `(select pickup_from + interval '12 hours' - now() from app.loans where exchange_id = $1)`,
    );
    await photograph(exchange);
    for (const student of [maya, noor])
      await call('confirm_photos_v1', { p_exchange_id: exchange }, student);
    return exchange;
  }
  /** Moves the loan into the past. `much` is an interval in SQL. The clock of Stripe never moves. */
  const pass = async (exchange, much) => {
    const { rows } = await db.query(`select (${much})::text as much, $1::uuid as exchange`, [
      exchange,
    ]);
    const values = [exchange, rows[0].much];
    await db.query(
      `update app.loans set pickup_from = pickup_from - $2::interval, return_by = return_by - $2::interval, due_at = due_at - $2::interval,
       picked_up_at = picked_up_at - $2::interval, returned_at = returned_at - $2::interval, inspect_until = inspect_until - $2::interval
       where exchange_id = $1`,
      values,
    );
    await db.query(
      `update app.exchanges set meet_before = meet_before - $2::interval where id = $1`,
      values,
    );
    await db.query(
      `update app.payments set capture_before = capture_before - $2::interval, pay_until = pay_until - $2::interval where exchange_id = $1`,
      values,
    );
    await db.query(
      `update app.cases set created_at = created_at - $2::interval where exchange_id = $1`,
      values,
    );
    await db.query(
      `update app.loan_decisions set review_until = review_until - $2::interval where exchange_id = $1`,
      values,
    );
  };
  const photograph = async (exchange) => {
    const { rows } = await db.query(`select item_id from app.loans where exchange_id = $1`, [
      exchange,
    ]);
    const photo = await ask('new_exchange_photo_v1', {
      p_student: noor,
      p_exchange: exchange,
      p_item: rows[0].item_id,
    });
    await ask('exchange_photo_stored_v1', { p_photo: photo });
  };
  const loanOf = async (exchange, student = noor) =>
    (await call('exchange_v1', { p_exchange_id: exchange }, student)).loan;
  /** Every payment of a loan, as our database knows it. */
  const paymentsOf = async (exchange) =>
    (
      await db.query(
        `select kind, state, total_cents::int as cents, intent from app.payments where exchange_id = $1 order by created_at`,
        [exchange],
      )
    ).rows;
  const codeOf = async (exchange) => {
    await call('check_v1', { p_exchange_id: exchange }, noor);
    return (await call('show_code_v1', { p_exchange_id: exchange }, maya)).code;
  };
  /** What the payment sheet on the phone does. */
  const confirm = (secret, card = 'pm_card_visa') =>
    stripe.paymentIntents.confirm(secret.split('_secret_')[0], {
      payment_method: card,
      return_url: 'https://example.com',
    });
  const atStripe = (secret) => readPayment(stripe, secret.split('_secret_')[0]);
  const stateOf = async (exchange) => {
    const { rows } = await db.query(
      `select deal.state || ' ' || payment.state as state from app.exchanges deal, app.payment_of(deal.id) payment where deal.id = $1`,
      [exchange],
    );
    return rows[0].state;
  };
  return {
    db,
    call,
    ask,
    pay,
    check,
    handOver,
    work,
    sale,
    loan,
    pass,
    photograph,
    loanOf,
    paymentsOf,
    codeOf,
    confirm,
    atStripe,
    stateOf,
  };
}

/** A seller with a finished sale of $38.00. The report time is over, and the worker sent the money. */
export async function paidSeller(accountNumber) {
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
  const plan = async () => {
    await ask('plan_work_v1');
    // A stand-in, and the balance of the whole test system: both are not what we test here.
    await db.exec(`update app.jobs set state = 'done'
      where kind = 'read_seller' or payload = '{"place": "platform"}'`);
  };
  /** One more sale of $38.00, until the seller has the money. With this card, it is in our balance at once. */
  const sell = async (card = 'pm_card_bypassPending') => {
    const exchange = await sale();
    await confirm((await pay(exchange)).clientSecret, card);
    assert.equal(await check(exchange), 'held');
    assert.deepEqual(await handOver(exchange, await codeOf(exchange)), { result: 'done' });
    await db.query(`update app.exchanges set ended_at = now() - interval '25 hours'`);
    return exchange;
  };
  const receive = async () => {
    await plan();
    assert.equal((await work()).problems, 0);
    // Stripe says in whole days when the money arrives.
    await db.exec(`update app.transfers set ready_at = now()`);
    await readNow();
  };
  const exchange = await sell();
  await receive();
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
    await plan();
    await jobsAgain();
    return (await money()).lines.find(({ kind }) => kind === 'withdrawal');
  };
  return {
    ...office,
    id,
    exchange,
    plan,
    sell,
    receive,
    money,
    withdraw,
    atStripe,
    inBooks,
    jobsAgain,
    readWithdrawal,
  };
}
